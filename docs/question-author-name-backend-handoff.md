# 질문 닉네임 저장: 백엔드·Supabase 변경 요청

2026-12-10 작성. 받는 쪽: ClassPin-BE 담당(에이전트). FE 작업에서 ClassPin-BE 소스는 읽기만 했으며 수정하지 않았다.

**상태: 완료(2026-12-11).** 백엔드(커밋 `3f09ab2`)와 DB(`20261211100000_question_author_name`, 로컬·운영)에 반영됐고, §7의 3번(FE의 400 재시도 삭제)도 끝났다. 아래 §2 "지금 상태"와 임시 안전장치 설명은 요청 당시의 기록이다.

## 1. 목표

청중이 "PIN 남기기"에서 닉네임을 적으면 그 이름으로 질문이 저장되고, 강사와 다른 청중의 질문 카드에 이름이 보여야 한다. 닉네임을 비우면 지금처럼 익명이다.

FE는 이미 준비되어 있다. 아래 변경이 배포되면 FE를 고치지 않아도 이름이 보인다.

## 2. 지금 상태 (확인한 사실)

| 항목 | 지금 상태 | 근거 |
|---|---|---|
| 요청 본문 | `authorName`을 받지 못한다. 보내면 400이다. | `application.yml`의 `fail-on-unknown-properties: true`, `SubmitQuestionRequest`에 필드 없음. 로컬에서 400 재현. |
| 저장 | `questions`에 닉네임 열이 없다. `is_anonymous`는 항상 `true`다. | `public.ohpin_submit_point_question` 본문 |
| 참여자 목록 | 이름을 돌려주지 않는다. | `private.find_lecture_questions` |
| 강사 목록 | 이름을 돌려주지 않는다. | `SupabaseQuestionRepository.list`, `SupabaseLectureRepository.QUESTIONS`의 `select` 문자열 |

FE의 임시 안전장치: `authorName`을 보낸 요청이 400이면 `authorName` 없이 한 번 더 보낸다. 그래서 지금은 닉네임을 적어도 익명으로 저장된다. 백엔드 배포 뒤 FE가 이 장치를 지운다(§7).

## 3. API 계약 (FE가 기대하는 모양)

### 3.1 요청: `POST /api/participant/lectures/{lectureId}/questions`

기존 필드는 그대로이고 선택 필드 하나가 늘어난다.

```json
{ "id": "uuid", "slideId": "uuid", "x": 0.4, "y": 0.6, "category": "concept", "marker": "pin", "text": "질문 내용", "authorName": "민찬" }
```

| 규칙 | 내용 |
|---|---|
| 선택 여부 | `authorName`은 없어도 된다. FE는 닉네임이 있을 때만 이 키를 보낸다. |
| 정리 | 앞뒤 공백을 뺀다(`strip`). |
| 익명 | 키가 없거나, `null`이거나, 공백만 있으면 익명이다. 오류가 아니다. |
| 길이 | 정리한 뒤 1~20자. 21자 이상이면 400이다. 글자 수는 `Rules.text`와 같이 코드 포인트로 센다. |
| 응답 | 지금과 같다(본문 없음). |

### 3.2 응답: 질문 행에 `author_name` 추가

아래 세 응답의 질문 객체마다 `"author_name": "민찬"` 또는 `"author_name": null`이 들어간다. 키 이름은 다른 열과 같은 snake_case다.

1. `GET /api/participant/lectures/{id}/questions`
2. `GET /api/instructor/lectures/{id}/questions`
3. `GET /api/instructor/courses` (질문을 포함한 자료 그래프)

### 3.3 바꾸지 않는 것

- `PATCH /api/participant/questions/{id}`: 닉네임은 제출 뒤 바꿀 수 없다. `QuestionContent`를 그대로 둔다.
- `DELETE`, 공감(`reaction`), 답변 API.
- 리모컨(`ohpin_remote_control`)과 AI 분석 입력(`private.insight_source`): 닉네임을 넣지 않는다.

## 4. Supabase 변경

### 4.1 마이그레이션 SQL

아래 SQL은 로컬 `ohpin_be` DB에서 `BEGIN … ROLLBACK`으로 시험했다(§6). 파일 이름은 예시다: `<timestamp>_question_author_name.sql`.

```sql
-- 참여자 닉네임: 질문에 선택 입력 닉네임(1~20자)을 저장하고 목록에 돌려준다. null이면 익명이다.
alter table public.questions
  add column author_name text
  constraint questions_author_name_check check (char_length(author_name) between 1 and 20);

-- 참여자는 INSERT 때만 닉네임을 쓸 수 있다. UPDATE 권한은 주지 않는다(제출 뒤 이름 변경 금지).
grant insert (author_name) on public.questions to authenticated;

-- 인자가 늘어나므로 옛 8인자 함수를 지운다. 남겨 두면 PostgREST가 두 함수 중 하나를 고르지 못한다(PGRST203).
drop function public.ohpin_submit_point_question(uuid, uuid, uuid, double precision, double precision, text, text, text);

create function public.ohpin_submit_point_question(
  target_id uuid, target_lecture_id uuid, target_slide_id uuid,
  target_x double precision, target_y double precision,
  target_category text, target_marker text, target_text text,
  target_author_name text default null
)
returns uuid
language plpgsql
set search_path to ''
as $function$
declare
  course uuid;
  version uuid;
  region uuid := gen_random_uuid();
  author text := nullif(btrim(target_author_name), '');
begin
  if not (select private.is_participant()) then
    raise exception 'Participant access required' using errcode = '42501';
  end if;
  if target_x is null or target_y is null or not (target_x between 0 and 1) or not (target_y between 0 and 1) then
    raise exception 'Invalid point coordinates' using errcode = '22023';
  end if;
  select m.course_id,s.material_version_id into course,version
  from public.slides s join public.material_versions mv on mv.id=s.material_version_id
  join public.materials m on m.id=mv.material_id join public.lectures l on l.id=m.lecture_id
  where s.id=target_slide_id and l.id=target_lecture_id and l.status='live' and l.presentation_interactions;
  if not found then raise exception 'Live slide unavailable' using errcode = '42501'; end if;
  insert into public.region_anchors(id,slide_id,material_version_id,kind,coords,created_by)
  values(region,target_slide_id,version,'point',jsonb_build_object('x',target_x,'y',target_y),'user');
  insert into public.questions(id,course_id,lecture_id,slide_id,region_id,author_id,is_anonymous,author_name,category,marker,raw_text,status,occurred_in)
  values(target_id,course,target_lecture_id,target_slide_id,region,(select auth.uid()),author is null,author,target_category,target_marker,btrim(target_text),'unanswered','live');
  return target_id;
end;
$function$;

revoke all on function public.ohpin_submit_point_question(uuid, uuid, uuid, double precision, double precision, text, text, text, text) from public, anon, authenticated;
grant execute on function public.ohpin_submit_point_question(uuid, uuid, uuid, double precision, double precision, text, text, text, text) to authenticated;

-- 참여자 질문 목록에 author_name을 더한다. 지금 정의에서 'author_name' 한 줄만 추가한 것이다.
create or replace function private.find_lecture_questions(target_lecture_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', question.id,
    'lecture_id', question.lecture_id,
    'slide_id', question.slide_id,
    'category', question.category,
    'marker', question.marker,
    'raw_text', question.raw_text,
    'status', question.status,
    'reaction_count', question.reaction_count,
    'reacted_by_me', exists (
      select 1
      from public.question_reactions as reaction
      where reaction.question_id = question.id
        and reaction.reactor_id = (select auth.uid())
    ),
    'is_mine', question.author_id = (select auth.uid()),
    'author_name', question.author_name,
    'created_at', question.created_at,
    'region_anchors', case when anchor.id is null then null else jsonb_build_object(
      'kind', anchor.kind,
      'coords', anchor.coords
    ) end,
    'answers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'body', answer.body,
        'created_at', answer.created_at
      ) order by answer.created_at)
      from public.answers as answer
      where answer.question_id = question.id
        and answer.visibility in ('participants', 'public')
    ), '[]'::jsonb)
  ) order by question.created_at desc), '[]'::jsonb)
  from public.questions as question
  left join public.region_anchors as anchor on anchor.id = question.region_id
  where (select auth.uid()) is not null
    and (select private.is_participant())
    and question.lecture_id = target_lecture_id
    and question.status <> 'archived'::public.question_status
    and exists (
      select 1
      from public.lectures as lecture
      where lecture.id = question.lecture_id
        and lecture.status = 'live'::public.lecture_status
    );
$$;
```

### 4.2 이렇게 만든 까닭

- **인자에 기본값(`default null`)**: 옛 백엔드가 인자 8개로 불러도 계속 동작한다. 그래서 DB를 먼저 배포할 수 있다.
- **옛 함수 삭제(`drop function`)**: 인자 수가 다른 같은 이름의 함수가 둘이면 PostgREST가 고르지 못한다. 삭제와 생성을 한 트랜잭션에서 한다.
- **`grant insert (author_name)`만 추가**: `questions`는 열 단위 권한을 쓴다. 이 줄이 없으면 함수(호출자 권한으로 실행)가 `permission denied`로 실패한다. `update` 권한은 주지 않으므로 참여자가 나중에 이름을 바꿀 수 없다.
- **`is_anonymous = (author is null)`**: 이름이 있으면 `false`가 된다. 지금 이 열을 읽는 백엔드·FE 코드는 없다.
- **RLS 정책, 트리거는 그대로**: `participants add live questions` 정책, 분당 제한 트리거(`limit_participant_question_rate`), 카테고리 검사 트리거는 손대지 않는다.
- **강사 읽기 권한은 추가 작업 없음**: `authenticated`는 `questions`에 표 단위 `SELECT`가 있고, 강사는 `owners view course questions` 정책으로 읽는다.

### 4.3 운영 DB에 적용할 때 주의

1. **운영 스키마의 기준은 FE 저장소의 마이그레이션 기록이다.** `ohpin_submit_point_question`의 최신 정의는 FE의 `20261005080000_ohpin_point_question.sql`이고, 그 뒤 FE에만 있는 마이그레이션(예: `20261025073404` 분당 제한)이 운영에 적용되어 있다. BE 저장소의 `supabase/migrations`는 47개에서 멈춰 있다. 어느 저장소에 새 파일을 둘지는 사용자에게 확인한다. 두 저장소에 같은 파일을 두는 것이 지금까지의 방식이다.
2. **적용 전에 운영의 현재 함수 정의를 확인한다.** `select pg_get_functiondef('private.find_lecture_questions(uuid)'::regprocedure);` 결과가 위 SQL과 `'author_name'` 한 줄만 다른지 본다. 로컬 DB와 FE 최신 정의가 같은 것은 확인했다. 운영 DB는 이번에 조회하지 않았다.
3. **적용 방식**: 지금까지 운영에는 `execute_sql`로 적용하고 `supabase_migrations.schema_migrations`에 저장소 파일의 버전을 그대로 기록했다. `apply_migration`은 새 버전 번호를 찍어 `supabase db push`와 어긋난다.
4. **스키마 캐시**: 적용 뒤 PostgREST가 새 함수 모양을 읽었는지 확인한다. 필요하면 `notify pgrst, 'reload schema';`를 실행한다.
5. **기존 행**: `author_name`은 모두 `null`로 남는다. 채워 넣을 값이 없다.
6. 강의가 없는 시간에 적용한다.

## 5. 백엔드 코드 변경

| 파일 | 바꿀 것 |
|---|---|
| `question/dto/SubmitQuestionRequest.java` | 레코드 끝에 `String authorName` 추가 |
| `question/controller/QuestionController.java` | `submit`에서 `b.authorName()`을 서비스로 넘김 |
| `question/service/QuestionService.java` | 닉네임 정리와 검사: `null`·공백 → `null`, 그 외 `strip` 뒤 20자 초과면 `IllegalArgumentException`(→ 400) |
| `question/repository/QuestionRepository.java`, `SupabaseQuestionRepository.java` | `submit`이 `target_author_name`을 RPC에 넘김. `list`의 `select` 문자열에 `author_name` 추가 |
| `lecture/repository/SupabaseLectureRepository.java` | `QUESTIONS` 상수의 `select` 문자열에 `author_name` 추가 |

주의할 점:

- **`Map.of`는 `null` 값을 받지 않는다.** `submit`은 지금 `Map.of(...)`로 인자를 만든다. 닉네임이 `null`이면 `NullPointerException`이 난다. 닉네임이 있을 때만 키를 넣거나 `HashMap`을 쓴다. SQL 함수에 기본값이 있으므로 키를 빼도 된다.
- **`Rules.text`는 그대로 쓸 수 없다.** `null`을 오류로 본다. 선택 값용 검사를 따로 둔다.
- **검사는 백엔드에서 먼저 한다.** DB 제약(`questions_author_name_check`)은 마지막 방어선이다. 21자가 DB까지 가면 `23514` 오류가 난다.
- **모르는 필드 거절 설정은 그대로 둔다.** `fail-on-unknown-properties: true`를 끄지 않는다.
- **OpenAPI**: `SubmitQuestionRequest`에 `authorName`이 보여야 한다. `OpenApiDocumentationTest`가 스키마를 고정하고 있으면 함께 고친다.

## 6. 시험

### 6.1 이미 한 시험 (로컬 `ohpin_be` DB, 실행 뒤 ROLLBACK)

| 번호 | 시험 | 결과 |
|---|---|---|
| 1 | 닉네임 `"  민찬  "`으로 제출 | 저장값 `민찬`, `is_anonymous=false` |
| 2 | 옛 방식(인자 8개)으로 제출 | 성공, 이름 `null`, `is_anonymous=true` |
| 3 | 공백만 있는 닉네임 | 성공, 이름 `null`, 익명 |
| 4 | 20자 닉네임 | 성공 |
| 5 | 21자 닉네임 | 제약 위반으로 실패(의도한 동작) |
| 6 | 참여자 목록 조회 | `author_name`이 행마다 들어옴 |
| 7 | 참여자가 `author_name`을 `UPDATE` | `permission denied`(의도한 동작) |
| 8 | 참여자가 질문 글 수정 | 지금처럼 성공 |
| 9 | 같은 이름의 함수 개수 | 1개 |

### 6.2 백엔드에서 할 시험

- 단위: 닉네임 정리 규칙(없음, `null`, 공백, 20자, 21자, 한글·이모지 글자 수).
- pgTAP: `supabase/tests/participant_point_anchors.sql`에 위 1~7번을 추가한다.
- HTTP: `authorName`이 있는 요청이 200이고, 세 조회 응답(§3.2)에 `author_name`이 나온다. `authorName` 없는 옛 요청도 200이다. 모르는 필드는 여전히 400이다.
- `scripts/integration-test.py`에 닉네임 제출 한 건을 더한다.

## 7. 배포 순서

1. **DB 마이그레이션** 적용. 옛 백엔드가 그대로 동작한다(§6.1의 2번).
2. **백엔드** 배포. 이때부터 닉네임이 저장되고 조회된다. FE는 고칠 것이 없다.
3. **FE 정리**(FE 쪽 일): `app/_service/lecture/class-session-service.ts`의 `submitQuestion`에 있는 400 재시도(`ponytail:` 주석)를 지운다. 2번이 운영에 반영된 것을 확인한 뒤에 한다.

1번과 2번의 순서를 바꾸면 안 된다. 백엔드가 먼저 나가면 `target_author_name` 인자를 모르는 DB 함수를 불러 제출이 실패한다.

## 8. FE 쪽 참고 (이미 구현됨)

- 보내기: `submitQuestion`이 닉네임이 있을 때만 `authorName`을 넣는다. 입력 칸은 20자로 제한한다.
- 읽기: 질문 행의 `author_name`을 `Question.authorName`으로 옮긴다.
- 보이기: 이름이 있으면 질문 카드에 첫 글자 동그라미와 이름이 보인다(강의 관리, 발표 화면, 청중 화면).
- 화면 규칙: `docs/ohpin-figma-ui-redesign.md`의 "청중 화면 PIN 남기기 시트와 닉네임".
