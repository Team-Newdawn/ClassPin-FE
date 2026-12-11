# ohpin 앞단을 CloudFront(서울)로 옮기는 설계

상태: 초안, 승인 대기. 작성일: 2026-11-17.
근거: `docs/frontend-performance-audit.md`(LAX 경유 측정), `docs/infra-capacity-analysis.md`(현재 구조),
2026-11-16 AWS 읽기 전용 분석.

## 1. 목적

1. 한국 사용자가 `ohpin.newdawn.co.kr`에 서울 가까운 곳으로 들어오게 한다.
2. 지금은 Cloudflare 무료 플랜이 한국 사용자를 미국 LAX로 보낸다.
   - 왕복 시간: LAX 약 330ms, 서울(ICN) 약 15ms.
   - 230KB 슬라이드 이미지: LAX 2.3~7.7초, ICN 약 0.1초.
3. 코드와 백엔드는 바꾸지 않는다. 앞단 경로만 바꾼다.

### 성공 기준

| 항목 | 기준 |
|---|---|
| 접속 지점 | 한국에서 응답 헤더 `x-amz-cf-pop`이 `ICN`으로 시작한다 |
| 슬라이드 이미지 230KB | 첫 다운로드 0.5초 이하 (지금 2.3초 이상) |
| `/login` 첫 바이트(TTFB) | 지금보다 짧다 (지금 430~530ms) |
| 기능 | 로그인, 폴더, 플레이어, 참여 페이지, 업로드, 보고서가 지금처럼 동작한다 |
| 되돌리기 | 문제가 생기면 5분 안에 지금 구조로 돌아간다 |

## 2. 범위

- 바꾸는 것: `ohpin.newdawn.co.kr` 하나.
- 바꾸지 않는 것:
  - `ohpinbe.newdawn.co.kr`(백엔드 주소). 지금처럼 Cloudflare를 지난다.
  - DNS 관리 회사. 지금처럼 Cloudflare가 DNS를 맡는다. 도메인 등록은 가비아 그대로다.
  - Supabase. 브라우저가 Supabase(인증, Realtime, 업로드)를 직접 부르는 길은 그대로다.
  - nginx, 컨테이너, 코드, 배포 workflow.
- 따로 하는 것: FE→BE 내부 연결(`REST_API_URL=http://ohpin-be:8080`). 백엔드 설정을 먼저 바꿔야 해서
  이 설계에 넣지 않는다(`infra-capacity-analysis.md` 7장).

## 3. 지금 구조와 바꾼 뒤 구조

```text
지금
브라우저 ─▶ Cloudflare(LAX) ─▶ EC2 nginx :443 ─▶ ohpin-fe :3002
                                             └─▶ ohpin-be :8082
ohpin-fe ─▶ Cloudflare ─▶ EC2 nginx ─▶ ohpin-be   (백엔드 호출)

바꾼 뒤
브라우저 ─▶ CloudFront(ICN) ─▶ EC2 nginx :443 ─▶ ohpin-fe :3002
ohpin-fe ─▶ Cloudflare ─▶ EC2 nginx ─▶ ohpin-be   (그대로)
```

## 4. 결정

### D1. DNS는 Cloudflare에 둔다

- `ohpin` 레코드만 바꾼다. 주황 구름(Cloudflare 경유) `A 3.37.50.52`를
  회색 구름(DNS만) `CNAME dxxxx.cloudfront.net`으로 바꾼다.
- 이유: 네임서버를 옮기지 않아도 된다. 다른 레코드(`ohpinbe`, 메일 등)는 그대로다.

### D2. 인증서는 ACM(us-east-1)에서 받는다

- CloudFront는 us-east-1(버지니아) 리전의 인증서만 쓸 수 있다.
- 검증은 DNS 방식이다. ACM이 준 CNAME 하나를 Cloudflare에 회색 구름으로 추가한다.
- 비용은 없다. 자동으로 갱신된다. 검증 CNAME은 갱신에 필요하므로 지우지 않는다.

### D3. 출발지(origin)는 EC2 공개 DNS, HTTPS만 쓴다

- 출발지 주소: `ec2-3-37-50-52.ap-northeast-2.compute.amazonaws.com`, 포트 443, TLS 1.2.
- 브라우저가 보낸 `Host`(`ohpin.newdawn.co.kr`)를 그대로 넘긴다. 이유는 두 가지다.
  1. nginx가 `Host`를 보고 FE로 보낼지 BE로 보낼지 정한다.
  2. CloudFront는 넘긴 `Host`와 서버 인증서 이름이 맞는지 확인한다.
- 서버와 HTTP(암호화 없음)로 통신하지 않는다. 로그인 토큰이 암호화 없이 오가기 때문이다.

### D4. 기본 규칙: 캐시하지 않고 모두 넘긴다

- 캐시 정책: `CachingDisabled`(4135ea2d-6df8-44a3-9df3-4b5a84be39ad).
- 출발지 요청 정책: `Managed-AllViewer`(216adef6-5c7f-47e4-b989-5492eafa07d3).
  헤더, 쿠키, 쿼리를 모두 넘긴다. `Authorization`, `Range`, Next.js `RSC` 헤더도 넘어간다.
- 허용 메서드: GET, HEAD, OPTIONS, PUT, POST, PATCH, DELETE.
- HTTP로 오면 HTTPS로 보낸다(redirect-to-https). HTTP/2, HTTP/3, IPv6를 켠다.
- 이유: 페이지와 API는 사람마다 결과가 다르다. `/api/pdf`, `/api/pdf/page`는 요청마다 RLS를
  확인해야 하고 브라우저 캐시를 쓰지 않는 계약이 있다(AGENTS.md). 캐시하지 않으면 이 계약이 그대로 지켜진다.

### D5. `/_next/static/*`만 캐시한다

- 캐시 정책: `CachingOptimized`(658327ea-f89d-4fab-a63d-7e88639e58f6). 출발지 요청 정책: `Managed-AllViewer`.
  - `Host`를 넘겨야 nginx가 FE로 보낸다. 출발지 요청 정책 값은 캐시 키에 들어가지 않는다.
- 메서드: GET, HEAD. 압축 켬.
- 이유: 이 파일들은 이름에 해시가 들어 있다. 배포가 바뀌면 이름도 바뀐다. 그래서 오래 캐시해도 안전하다.
- `/_next/image`는 캐시하지 않는다(기본 규칙). `CachingOptimized`는 쿼리를 캐시 키에서 빼서,
  다른 이미지가 같은 캐시를 쓰게 된다. 필요하면 측정 뒤에 쿼리를 넣은 정책을 따로 만든다.

### D6. 응답 대기 시간은 120초, 연결 유지 60초

- `OriginReadTimeout` 120초(최대값). 패킷 사이 간격에도 적용된다.
  - 보고서 스트리밍과 변환 진행(NDJSON)이 중간에 끊기지 않게 한다. 지금 Cloudflare 한도는 100초다.
  - FE→BE 구간은 아직 Cloudflare 100초를 지난다. 6단계 내부 연결 뒤에 사라진다.
- `OriginKeepaliveTimeout` 60초. 서버와 연결을 다시 쓰므로 TLS 연결 횟수가 준다.

### D7. 보안 그룹은 새로 만들어 "하나 더" 붙인다

- 새 그룹 `ohpin-cloudfront-443`: 443을 `com.amazonaws.global.cloudfront.origin-facing`
  (`pl-22a6434b`)에서만 허용한다.
- 이 목록은 규칙 55개로 계산된다. 기존 그룹(규칙 한도 60)에 넣으면 한도를 넘는다. 그래서 새 그룹을 만든다.
- 기존 그룹 `sg-0866b0b28cac8d750`은 그대로 둔다. Cloudflare 규칙은 계속 필요하다.
  1. `ohpinbe`가 Cloudflare를 지나 들어온다.
  2. 되돌릴 때 필요하다.
- 주의: 인스턴스에 그룹을 붙이는 명령(`modify-instance-attribute --groups`)은 목록 전체를 바꾼다.
  두 그룹을 함께 적어야 한다. 기존 그룹이 빠지면 FE와 BE가 함께 멈춘다.

### D8. 요금은 종량제(pay-as-you-go) 무료 한도를 쓴다

- 상시 무료: 매달 전송 1TB, 요청 1,000만 건. 지금 서버 전송량은 하루 0.01~0.07GB다.
- 월정액 Free 플랜(요청 100만 건, 100GB)은 쓰지 않는다. 강사 화면은 5초마다, 참여자는 30초마다
  상태를 확인한다. 수업이 몰리면 100만 건을 넘을 수 있다.
- AWS Budgets에 월 5달러 알림을 만든다. 지금 예산 알림이 하나도 없다.

### D9. WAF는 처음에는 붙이지 않는다

- CloudFront에는 기본 DDoS 방어(Shield Standard)가 자동으로 들어 있다.
- 지금 Cloudflare 무료 플랜에서 `ohpin`에 따로 건 규칙이 있는지 사용자가 확인한다(8장 확인 1).
  규칙이 있으면 WAF 규칙으로 옮길지 따로 정한다.

## 5. 백엔드 영향

| 항목 | 영향 |
|---|---|
| `ohpinbe.newdawn.co.kr` 주소, DNS, Cloudflare 설정 | 없음. 그대로다 |
| BE가 받는 요청 | 없음. 브라우저는 BE를 직접 부르지 않는다. FE 서버만 부르고, 그 길은 그대로다 |
| BE CORS 설정 | 없음. 브라우저가 BE를 직접 부르지 않는다 |
| 서버 보안 그룹 | 허용 규칙만 더한다. 기존 규칙은 그대로다 (D7 주의 사항만 지키면 된다) |
| 서버 부하 | 시험 요청 몇십 건. 전환 뒤에는 정적 파일 요청이 줄어든다 |

FE 코드는 Cloudflare 전용 헤더(`CF-Connecting-IP` 등)를 쓰지 않는다(2026-11-17 검색).

## 6. 모르는 것과 확인 방법

서버에 들어가지 않고 4단계 시험으로 확인한다.

| 모르는 것 | 4단계 결과로 알 수 있는 것 | 다음 행동 |
|---|---|---|
| 서버 인증서가 공인 인증서인가 | 200이면 공인, 502이면 Cloudflare 전용(Origin CA) | 502이면 서버에 Let's Encrypt를 설치한다(서버 접속, 별도 승인) |
| nginx가 `Host: ohpin.newdawn.co.kr`을 FE로 보내는가 | `/login`이 OhPin 화면이면 맞다 | 아니면 nginx 설정을 확인한다(서버 접속) |
| nginx가 Cloudflare IP만 허용(`allow`)하는가 | 403이면 그렇다 | nginx 설정에 CloudFront를 더한다(서버 접속) |
| nginx 로그의 방문자 IP | 서비스 동작과 관계없다 | 전환 뒤 `X-Forwarded-For` 기준으로 바꾼다(나중에) |

## 7. 진행 순서

각 단계는 실행 전에 명령을 보여 주고 승인을 받는다. AWS CLI가 root 계정이므로 바꾸는 명령은 하나씩 승인받는다.

| 단계 | 하는 일 | 사용자 영향 | 확인 | 되돌리기 |
|---|---|---|---|---|
| 0 | EBS 스냅샷을 만든다(30GB, 월 약 1.5달러) | 없음 | 스냅샷 `completed` | 스냅샷 삭제 |
| 1 | ACM 인증서 신청, Cloudflare에 검증 CNAME 추가(사용자) | 없음 | 상태 `ISSUED` | 인증서 삭제, CNAME 삭제 |
| 2 | 보안 그룹 생성, 인스턴스에 두 그룹 연결 | 없음 | 연결 직후 그룹 2개 확인, `https://ohpin.newdawn.co.kr/login` 200 | `--groups sg-0866b0b28cac8d750`로 되돌림 |
| 3 | CloudFront 배포 생성(별칭 `ohpin.newdawn.co.kr` + ACM 인증서) | 없음. DNS가 아직 가리키지 않는다 | 상태 `Deployed` | 배포 끄고 삭제 |
| 4 | 시험(아래) | 없음 | 아래 표 | 해당 없음 |
| 5 | DNS 전환(강의 없는 시간) | 있음 | 아래 감시 항목 | 레코드를 주황 구름 `A 3.37.50.52`로 되돌림 |
| 6 | 예산 알림, 정리 작업 | 없음 | | |

### 4단계 시험

DNS를 바꾸지 않고, 제 컴퓨터에서만 주소를 CloudFront로 보낸다.
`curl --connect-to ohpin.newdawn.co.kr:443:dxxxx.cloudfront.net:443 https://ohpin.newdawn.co.kr/...`

| 요청 | 기대 결과 |
|---|---|
| `GET /login` | 200, OhPin 로그인 HTML, `x-amz-cf-pop: ICN…` |
| `GET /_next/static/…`(로그인 HTML에 있는 파일) 두 번 | 200, 두 번째에 `x-cache: Hit from cloudfront` |
| `GET /api/rest/me`(토큰 없음) | 지금 Cloudflare 경로와 같은 상태 코드(401 등) |
| `GET /api/pdf/page?…`(토큰 없음) | 지금과 같은 거절 코드, `cache-control: no-store` 유지 |
| `GET http://…/login` | 301, HTTPS로 이동 |
| 230KB 이미지 크기 파일 다운로드 시간 | 지금 경로와 비교해서 기록한다 |

로그인이 필요한 확인(플레이어, 참여 페이지)은 별도 headless Chrome에서
`--host-resolver-rules`로 같은 방법을 쓴다. 이때도 읽기만 한다.

### 5단계 전환

1. 강의가 없는 시간에 한다. 시작 전에 LIVE 강의와 최근 질문 수를 확인한다.
2. Cloudflare에서 `ohpin` 레코드를 회색 구름 `CNAME dxxxx.cloudfront.net`, TTL 60초로 바꾼다.
3. 30분 동안 감시한다.
   - CloudFront 5xx 비율(CloudWatch `5xxErrorRate`)이 1%를 넘으면 되돌린다.
   - 로그인, 폴더 열기, 플레이어, 참여 페이지를 한 번씩 연다(읽기만).
4. 하루 뒤 문제가 없으면 TTL을 기본값(자동)으로 둔다.

되돌리기: 레코드를 주황 구름 `A 3.37.50.52`로 바꾼다. TTL 60초라서 약 1분 뒤 대부분 돌아온다.

## 8. 사용자가 확인할 것

1. Cloudflare 대시보드에서 `ohpin`에 걸린 규칙(Page Rules, Cache Rules, WAF, Redirect Rules)이 있는가.
   회색 구름으로 바꾸면 이 규칙들은 더 이상 동작하지 않는다.
2. 전환 시간대(예: 평일 저녁 강의가 없는 시간).

## 9. 이 설계에 넣지 않은 것 (따로 승인)

- 보안 그룹 정리: 22·3001·3306·3307이 전 세계에 열려 있다. 443에 Cloudflare `103.31.4.0/22`가 빠져 있다.
- 출발지 보호 헤더: 지금은 CloudFront를 쓰는 누구나 서버 443에 닿을 수 있다(지금 Cloudflare도 같다).
  막으려면 CloudFront가 비밀 헤더를 붙이고 nginx가 검사해야 한다. 서버 접속이 필요하다.
- FE→BE 내부 연결(백엔드 순서 조정 필요).
- `ohpinbe`를 CloudFront로 옮기는 일. 브라우저가 직접 부르지 않으므로 사용자 체감 이득이 작다.
- 중지된 `SOi_BE` 인스턴스와 볼륨 정리, CloudWatch 경보.
