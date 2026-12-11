### 작업 내용

**지금 상태**

- #11(`fe111ad`, 11-02)과 #12(`306017a`, 11-17)는 `main`에 합쳐졌습니다. 하지만 두 배포가 모두 실패했습니다.
  | 배포 | 멈춘 단계 | 메시지 |
  |---|---|---|
  | #11 (11-02) | Prepare production environment file | `Missing required key in ENV_FILE: SPRING_PROFILES_ACTIVE` |
  | #12 (11-17) | Run tests | `ApiRequestLoggingFilterTest > logsSuccessfulApiRequestWithoutLoggingRequestBody FAILED` |
- 그래서 운영 서버의 백엔드는 아직 10월 15일 이미지(#7)입니다. 아래 변경이 하나도 적용되지 않았습니다.
  - #11: `ohpin` docker 네트워크, 메모리 상한 1g, 힙 40%, `/tmp` 디스크 볼륨, 변환 동시 1개, 예전 이미지 정리
  - #12: 변환 `start` 이벤트, 인증 캐시, 2xx 로그 DEBUG, `courses?include=false`
- workflow 순서는 테스트 → 이미지 빌드 → ENV_FILE 검사입니다. 테스트만 고치면 ENV_FILE 검사에서 다시 멈춥니다. **두 가지를 모두 고쳐야 합니다.**

**할 일 1: 테스트 고치기**

- 원인: #12가 2xx 로그를 `DEBUG`로 바꿨습니다. 그런데 테스트는 출력에 `DEBUG` 줄이 있다고 검사합니다(`ApiRequestLoggingFilterTest.java:28`). 기본 로그 레벨은 INFO라서 DEBUG 줄은 출력되지 않습니다.
- 고치는 방법(둘 중 하나):
  1. 테스트가 바뀐 의도를 검사하게 합니다. 기본 레벨에서 2xx 요청은 `http.server.request.completed` 줄을 남기지 않는다고 확인합니다.
  2. 테스트 안에서만 그 로거를 DEBUG로 올리고, 지금 검사(요청 본문이 로그에 없음)를 유지합니다.
- [ ] `./gradlew test`가 로컬에서 통과합니다.

**할 일 2: ENV_FILE 고치기**

- 원인: 검사 규칙(`deploy.yml`의 `required_keys`)은 10월 15일 성공 때와 같습니다. ENV_FILE secret이 10월 22일에 다시 올라갔고, 그때 `SPRING_PROFILES_ACTIVE=prod` 줄이 빠진 것으로 보입니다. 검사는 처음 빠진 항목 하나만 알려 주므로 다른 항목도 빠졌을 수 있습니다.
- GitHub → Settings → Secrets and variables → Actions → `ENV_FILE`에 아래 10개가 모두 있는지 확인하고, 파일 전체를 다시 올립니다.
  - [ ] `SPRING_PROFILES_ACTIVE=prod` (이 값과 정확히 같아야 합니다)
  - [ ] `SUPABASE_URL`
  - [ ] `SUPABASE_PUBLISHABLE_KEY`
  - [ ] `ALLOWED_ORIGINS` (`https://ohpin.newdawn.co.kr`)
  - [ ] `PORT` (`8080`)
  - [ ] `API_BIND_ADDRESS` (`127.0.0.1`. 다른 값이면 `deploy-production.sh`가 멈춥니다)
  - [ ] `API_PORT` (`8082`. nginx가 이 포트를 봅니다)
  - [ ] `CONVERSION_MAX_CONCURRENT` (값은 `compose.yml`의 `1`이 우선합니다. 그래도 검사 때문에 줄은 있어야 합니다)
  - [ ] `GRAFANA_ADMIN_USER`
  - [ ] `GRAFANA_ADMIN_PASSWORD`

**할 일 3: 배포**

1. FE의 "준비 끝" 댓글을 기다립니다(아래 "순서").
2. 테스트 수정을 `main`에 합칩니다. 그러면 배포가 자동으로 시작됩니다. 수업이 없는 시간에 합칩니다.

**배포 뒤 확인**

- [ ] Actions 로그 끝에 `OhPin backend deployment completed`가 나옵니다.
- [ ] 서버에서 `docker inspect ohpin-be --format '{{json .NetworkSettings.Networks}}'`에 `ohpin`이 보입니다.
- [ ] `docker stats --no-stream ohpin-be`의 LIMIT가 `1GiB`입니다.
- [ ] 강사 로그인 → 폴더 → 자료 열기, PPTX 변환 1건이 됩니다.

**되돌리기**

- 헬스 체크가 실패하면 `deploy-production.sh`가 이전 이미지로 자동으로 되돌립니다.

**순서 (FE와 주고받기)**

| 순서 | 누가 | 할 일 |
|---|---|---|
| 1 | FE | 서버 스냅샷, 스왑 2GB 추가. 끝나면 이 이슈에 댓글로 알립니다 |
| 2 | BE | 할 일 1~3 |
| 3 | FE | FE ENV_FILE에 `REST_API_URL=http://ohpin-be:8080`을 넣고 다시 배포합니다 |

- 1이 먼저인 이유: 지금 서버에 스왑이 없습니다. FE 1g와 BE 1g 상한이 함께 차면 서버가 멈출 수 있습니다(2026-11-07 장애와 같은 종류).
- 3은 2 뒤에만 합니다. FE 배포 스크립트는 바꾸기 전에 `http://ohpin-be:8080/api/`가 401을 주는지 확인합니다. 백엔드가 네트워크에 없으면 FE 배포만 멈추고 운영 FE는 그대로 돕니다.

### 작업 이유

- #8과 #9의 작업이 `main`에는 있지만 운영에는 없습니다.
- 이 배포가 끝나야 FE→BE 요청이 서버 안에서 바로 가고, 메모리 상한과 변환 제한이 적용됩니다.

### 참고 사항

- 실패한 배포: Actions "Deploy OhPin backend" — `fe111ad`(2026-11-02 16:13 KST), `306017a`(2026-11-17 17:44 KST).
- FE 쪽 준비: FE 컨테이너는 이미 `ohpin` 네트워크에 있고 `http://ohpin-be`를 허용합니다(FE `scripts/deploy-ec2.sh`, `app/_infrastructure/server/rest-origin.ts`).
- 관련: #8, #9, #11, #12
