"use strict";

const lessonDiagrams = {
  slice: {
    type: "memory",
    title: "슬라이스가 가리키는 배열",
    panels: [
      {
        label: "append 직전",
        rows: [
          ["a · a[:1:1]", "같은 배열", [1, 2], "base"],
        ],
      },
      {
        label: "append 후 b[0] = 9",
        rows: [
          ["a", "기존 배열", [1, 2], "base"],
          ["b", "새 배열", [9, 2], "good"],
        ],
      },
    ],
  },
  map: {
    type: "lanes",
    title: "값이 같아도 조회 결과는 다르다",
    rows: [
      ["키가 있음", [["m[\"retries\"]", "저장된 값 0"], ["0, true", "값과 존재 여부", "good"]]],
      ["키가 없음", [["m[\"missing\"]", "조회 실패"], ["0, false", "zero value와 존재 여부", "wait"]]],
    ],
  },
  interface: {
    type: "lanes",
    title: "interface의 동적 타입과 값",
    rows: [
      ["nil interface", [["동적 타입 없음"], ["동적 값 없음"], ["== nil", "true", "good"]]],
      ["typed nil", [["동적 타입", "*MyError"], ["동적 값", "nil 포인터"], ["== nil", "false", "wait"]]],
    ],
  },
  errors: {
    type: "flow",
    title: "errors.Is가 감싼 원인까지 내려가는 길",
    steps: [["바깥 에러", "load: …"], ["현재 노드 검사", "직접 비교 · 사용자 정의 Is"],
      ["일치하지 않으면 Unwrap", "다음 에러를 검사", "wait"], ["원인과 일치", "예: io.EOF", "good"]],
  },
  goroutine: {
    type: "timeline",
    title: "하나의 P에서 G가 바뀌는 예",
    ticks: [["G1 실행", "M이 P를 확보해 실행"], ["G1 대기", "채널에서 블록됨", "wait"],
      ["G2 선택", "실행 가능한 G를 탐색"], ["G2 실행", "M이 선택한 G를 실행", "good"]],
  },
  channel: {
    type: "flow",
    title: "빈 버퍼가 없어질 때 송신자가 기다리는 곳",
    steps: [["채널 버퍼", "용량 1 · 점유 0"], ["첫 송신", "버퍼에 복사 · 점유 1", "good"],
      ["다음 송신", "빈 칸과 대기 수신자 없음", "wait"], ["sendq", "수신자가 공간을 낼 때까지 대기", "wait"]],
  },
  "channel-close": {
    type: "timeline",
    title: "닫힌 채널에서 수신하는 순서",
    ticks: [["close(ch)", "버퍼에 7이 남아 있음"], ["첫 수신", "7, true · 버퍼를 비움", "good"],
      ["그 뒤 수신", "0, false · 즉시 반환", "wait"]],
  },
  select: {
    type: "lanes",
    title: "select에서 진행 가능한 case",
    rows: [
      ["송신만 준비", [["out <- value"], ["송신 선택", "", "good"]]],
      ["취소만 준비", [["<-ctx.Done()"], ["취소 처리", "", "wait"]]],
      ["둘 다 준비", [["송신 · 취소"], ["둘 중 하나 선택", "선언 순서와 무관", "good"]]],
    ],
  },
  context: {
    type: "lanes",
    title: "부모와 자식의 취소 전파",
    rows: [
      ["부모 취소", [["cancelParent()"], ["부모와 자식 Done 닫힘", "자식의 하위에도 전파", "wait"]]],
      ["자식만 취소", [["cancelChild()"], ["자식과 그 하위만 취소", "부모의 Done은 열려 있음", "good"]]],
    ],
  },
  mutex: {
    type: "timeline",
    title: "같은 락으로 중간 상태를 가리는 순서",
    ticks: [["G1 Lock", "임계 구역에 들어감"], ["G1 갱신", "관련 필드를 함께 수정", "wait"],
      ["G1 Unlock", "갱신 완료"], ["G2 Lock", "완료된 상태를 읽음", "good"]],
  },
  "happens-before": {
    type: "flow",
    title: "채널이 두 고루틴의 순서를 잇는다",
    steps: [["값 쓰기", "송신 고루틴"], ["ready에 송신", "채널 동기화", "good"],
      ["ready 수신 완료", "대응하는 송신 이후", "good"], ["값 읽기", "수신 고루틴"]],
  },
  defer: {
    type: "lanes",
    title: "등록 순서와 반환 시 호출 순서",
    rows: [
      ["등록", [["defer A(x)", "현재 x를 인자로 저장"], ["defer B()", "목록의 앞에 추가"]]],
      ["함수 반환", [["B 실행", "나중에 등록", "good"], ["A 실행", "등록할 때 저장한 x 사용", "good"]]],
    ],
  },
  escape: {
    type: "lanes",
    title: "주소가 어디까지 쓰이는지 추적",
    rows: [
      ["로컬 사용", [["&x", "주소 이용"], ["함수 범위 안에서 끝남"], ["스택에 둘 수 있음", "", "good"]]],
      ["참조가 오래 유지", [["&x", "주소 전달"], ["호출 범위 밖에서 사용"], ["힙에 둘 대상으로 표시", "", "wait"]]],
    ],
  },
  gc: {
    type: "flow",
    title: "작은 슬라이스가 큰 배열을 살려 두는 이유",
    steps: [["GC 루트", "예: 고루틴 스택"], ["작은 슬라이스", "포인터가 배열 일부를 가리킴"],
      ["큰 backing array", "도달 가능한 할당이므로 유지", "good"]],
  },
  "heap-profile": {
    type: "bars",
    title: "같은 코드의 두 힙 지표 예시",
    rows: [
      ["alloc_space", 100, "누적 100 MB", "base"],
      ["inuse_space", 4, "살아 있는 4 MB", "good"],
    ],
    note: "막대는 같은 바이트 척도에서 비교합니다.",
  },
  trace: {
    type: "timeline",
    title: "고루틴이 깨어난 시점과 실제 실행 시점",
    ticks: [["Blocked", "I/O 완료를 기다림", "wait"], ["Runnable", "깨어났지만 실행 순서 대기", "wait"],
      ["Running", "P에서 Go 코드 실행", "good"]],
  },
  "control-plane": {
    type: "flow",
    title: "Pod 생성에서 컨테이너 시작까지",
    steps: [["API 서버", "Pod 명세를 받아 저장"], ["scheduler", "Pod를 노드에 바인딩"],
      ["kubelet", "할당된 Pod를 관찰"], ["컨테이너 런타임", "컨테이너 시작", "good"]],
  },
  "api-request": {
    type: "flow",
    title: "리소스 쓰기 요청의 주요 검사 순서",
    steps: [["인증", "요청자 식별"], ["인가", "작업 권한 확인"],
      ["Admission", "정책 적용 · 변경 또는 거부", "wait"], ["검증 · 저장", "API 객체 반영", "good"]],
  },
  etcd: {
    type: "timeline",
    title: "compaction이 정리하는 것은 오래된 변경 이력",
    ticks: [["rev 101", "정리된 과거 이력", "wait"], ["rev 102", "compaction 경계", "wait"],
      ["rev 104", "현재 키 상태", "good"]],
  },
  "spec-status": {
    type: "lanes",
    title: "원하는 상태와 관찰한 세대",
    rows: [
      ["spec 갱신", [["Deployment", "replicas = 5"], ["generation = 7", "새로 요청한 세대", "good"]]],
      ["status 갱신 전", [["컨트롤러", "기존 availableReplicas = 3"], ["observedGeneration = 6", "아직 이전 세대의 상태", "wait"]]],
    ],
  },
  "resource-version": {
    type: "lanes",
    title: "같은 필드가 연결하는 두 요청",
    rows: [
      ["목록과 감시", [["List의 resourceVersion", "컬렉션 스냅샷 기준"], ["Watch 시작", "목록 이후 변경을 이어 받음", "good"]]],
      ["단일 객체 갱신", [["Get의 resourceVersion", "읽은 객체의 버전"], ["Update에 전달", "낡은 버전이면 충돌", "wait"]]],
    ],
  },
  watch: {
    type: "timeline",
    title: "List의 스냅샷에서 Watch 이벤트로",
    ticks: [["RV A", "List로 초기 상태 확보"], ["RV B", "Watch 변경 반영", "good"],
      ["연결 끊김", "마지막 RV B 보관", "wait"], ["RV B에서 재개", "이력이 남아 있으면 이어서 감시", "good"]],
  },
  conflict: {
    type: "flow",
    title: "충돌을 해소하려면 읽기부터 다시",
    steps: [["Get", "RV A로 읽음"], ["다른 쓰기", "서버의 객체는 RV B로 변경"],
      ["Update RV A", "409 Conflict", "wait"], ["Get RV B → Update", "최신 객체에서 변경 재계산", "good"]],
  },
  ownership: {
    type: "lanes",
    title: "같은 이름을 써도 소유자는 UID로 구별",
    rows: [
      ["보존된 참조", [["ReplicaSet", "ownerReference.uid = A"], ["옛 Deployment", "web · UID A"]]],
      ["같은 이름으로 재생성", [["새 Deployment", "web · UID B"], ["옛 참조는 UID A", "새 객체를 가리키지 않음", "wait"]]],
    ],
  },
  pod: {
    type: "lanes",
    title: "Pod 안의 두 컨테이너가 공유하는 것",
    rows: [
      ["Pod 네트워크", [["사이드카", "같은 Pod 안에서 연결"], ["localhost:8080", "공유 IP와 포트 공간", "good"], ["앱", "8080에서 수신"]]],
      ["Pod 볼륨", [["앱", "마운트 /data"], ["같은 볼륨", "두 컨테이너가 이름으로 참조", "good"], ["사이드카", "마운트 /shared"]]],
    ],
  },
  deployment: {
    type: "flow",
    title: "Deployment부터 Pod까지의 제어 관계",
    steps: [["Deployment", "원하는 템플릿과 복제본 수"], ["Deployment 컨트롤러", "ReplicaSet을 생성·조절"],
      ["ReplicaSet 컨트롤러", "관리하는 Pod 수를 맞춤"], ["Pod", "필요한 수만큼 생성", "good"]],
  },
  resources: {
    type: "lanes",
    title: "CPU request와 limit가 쓰이는 시점",
    rows: [
      ["배치 판단", [["CPU request", "새 Pod가 요청한 양"], ["allocatable − 기존 request", "노드에 배치할 여유 계산", "good"]]],
      ["실행 중", [["CPU limit", "실행 중 적용되는 상한"], ["CPU throttling", "할당된 실행 시간 소진 시 대기", "wait"]]],
    ],
  },
  scheduler: {
    type: "flow",
    title: "통과한 노드만 점수를 받는다",
    steps: [["대기 Pod", "노드 후보 전체"], ["Filter", "하드 조건을 만족한 후보만 남김", "wait"],
      ["Score", "후보가 여러 개면 우선순위 계산"], ["바인딩", "선택한 노드 기록", "good"]],
  },
  kubelet: {
    type: "flow",
    title: "노드 할당 뒤 kubelet이 넘기는 정보",
    steps: [["할당된 Pod", "spec.nodeName이 채워짐"], ["kubelet SyncPod", "Pod 명세 · 상태 · 이미지 인증"],
      ["런타임", "컨테이너 생성과 시작 처리", "good"]],
  },
  probes: {
    type: "lanes",
    title: "probe 실패 결과가 쓰이는 두 곳",
    rows: [
      ["Readiness", [["실패 임계값 도달"], ["Pod가 NotReady"], ["일반 서비스 엔드포인트에서 제외", "", "wait"]]],
      ["Liveness", [["실패 임계값 도달"], ["kubelet이 실패를 감지"], ["컨테이너 재시작", "", "wait"]]],
    ],
  },
  service: {
    type: "flow",
    title: "클라이언트 포트와 백엔드 포트의 연결",
    steps: [["클라이언트", "Service IP의 443으로 연결"], ["Service port", "443"],
      ["Pod targetPort", "8443에서 앱이 수신", "good"]],
  },
  "endpoint-slice": {
    type: "lanes",
    title: "EndpointSlice의 주소와 준비 조건",
    rows: [
      ["준비된 Pod", [["주소 · 포트"], ["ready: true", "일반 트래픽 후보", "good"]]],
      ["준비 중인 Pod", [["주소 · 포트"], ["ready: false", "Slice에는 있어도 일반 트래픽 후보에서 제외", "wait"]]],
      ["종료 중인 Pod", [["terminating: true"], ["serving을 별도로 확인", "종료 중에도 연결을 처리할 수 있음", "neutral"]]],
    ],
  },
  "service-routing": {
    type: "lanes",
    title: "규칙을 만드는 경로와 패킷을 보내는 경로",
    rows: [
      ["구성 변경", [["Service · EndpointSlice"], ["kube-proxy"], ["iptables 규칙 갱신", "", "good"]]],
      ["패킷 처리", [["Service IP로 전송"], ["노드 커널의 DNAT"], ["Pod IP와 포트로 전달", "", "good"]]],
    ],
  },
  "network-policy": {
    type: "flow",
    title: "양쪽 Pod가 모두 격리된 연결",
    steps: [["출발 Pod"], ["egress 허용", "목적지와 포트 검사", "wait"],
      ["ingress 허용", "출발지와 포트 검사", "wait"], ["도착 Pod", "두 방향 모두 통과", "good"]],
  },
  pvc: {
    type: "flow",
    title: "WaitForFirstConsumer의 바인딩 시점",
    steps: [["PVC Pending", "소비 Pod 대기", "wait"], ["소비 Pod가 생김"],
      ["스케줄링에서 위치 고려", "노드와 볼륨 토폴로지"], ["PV 준비 · 바인딩", "필요하면 동적 프로비저닝", "good"]],
  },
  finalizer: {
    type: "timeline",
    title: "삭제 요청에서 실제 삭제까지",
    ticks: [["DELETE", "deletionTimestamp 기록"], ["finalizer 남음", "객체 유지 · 담당자가 정리", "wait"],
      ["마지막 finalizer 제거", "정리 완료"], ["객체 삭제", "유예 기간이 끝난 뒤", "good"]],
  },
  crd: {
    type: "flow",
    title: "API 타입 등록과 작업 실행 사이",
    steps: [["CRD 등록", "그룹 · 버전 · 스키마"], ["Custom Resource 생성", "예: Backup 객체 저장"],
      ["컨트롤러가 관찰", "의도와 현재 상태 비교"], ["백업 실행", "컨트롤러가 구현하는 동작", "good"]],
  },
  informer: {
    type: "flow",
    title: "변경이 공유 캐시와 이벤트 핸들러에 닿는 순서",
    steps: [["API 서버", "List · Watch"], ["Reflector", "변경을 내부 큐에 전달"],
      ["Indexer", "객체를 캐시에 반영", "good"], ["이벤트 핸들러", "캐시 반영 뒤 알림"]],
  },
  deepcopy: {
    type: "lanes",
    title: "구조체 복사와 DeepCopy의 map 공유 차이",
    rows: [
      ["구조체 대입", [["원본 · 복사본"], ["하나의 Labels map", "두 구조체가 같은 데이터를 봄", "wait"]]],
      ["DeepCopy()", [["원본 map에서 항목 복사"], ["복사본 전용 Labels map", "복사본의 수정이 원본에 전달되지 않음", "good"]]],
    ],
  },
  workqueue: {
    type: "timeline",
    title: "처리 중 같은 키가 다시 들어오는 경우",
    ticks: [["Get(key)", "키를 processing으로 이동"], ["Add(key)", "처리 중이므로 dirty 표시", "wait"],
      ["Done(key)", "processing에서 제거"], ["다시 대기열로", "dirty인 키를 다음 처리에 전달", "good"]],
  },
  reconcile: {
    type: "flow",
    title: "키 하나로 매번 현재 상태부터 다시 읽는다",
    steps: [["namespace/name", "큐에서 꺼낸 키"], ["현재 상태 읽기", "spec과 종속 리소스 관찰"],
      ["차이 계산", "원하는 상태와 비교"], ["필요한 변경만 적용", "이미 일치하면 유지", "good"]],
  },
  idempotence: {
    type: "timeline",
    title: "안정적인 키로 이전 성공을 찾는 과정",
    ticks: [["첫 reconcile", "고정된 이름으로 생성"], ["status 기록 전 중단", "자식은 이미 존재", "wait"],
      ["다음 reconcile", "같은 키로 Get"], ["기존 객체 사용", "필요한 것만 갱신", "good"]],
  },
  "controller-context": {
    type: "flow",
    title: "Reconcile에 들어온 취소 신호를 API 호출까지",
    steps: [["상위 context", "취소 신호 발생", "wait"], ["Reconcile(ctx, req)", "전달받은 ctx 사용"],
      ["Get(ctx, …) · Patch(ctx, …)", "같은 취소 경계를 공유", "good"], ["요청이 취소를 관찰", "진행하던 I/O 중단", "good"]],
  },
  retry: {
    type: "lanes",
    title: "Reconcile이 반환한 값에 따른 다음 처리",
    rows: [
      ["일반 에러", [["err ≠ nil"], ["rate limiter", "백오프를 적용해 재시도", "wait"]]],
      ["시간을 정해 다시 확인", [["RequeueAfter · err = nil"], ["지정 시간에 예약", "worker는 다음 키 처리", "good"]]],
      ["종료 에러", [["TerminalError"], ["이 결과로 재큐잉하지 않음", "", "neutral"]]],
    ],
  },
  "rollout-debug": {
    type: "lanes",
    title: "처음 막힌 경계에서부터 관찰",
    rows: [
      ["노드 미할당", [["FailedScheduling"], ["scheduler 이벤트", "CPU·메모리 요청이나 볼륨 배치", "wait"]]],
      ["노드 할당됨", [["ImagePullBackOff"], ["kubelet 이벤트", "이미지 이름·인증·접근", "wait"]]],
      ["컨테이너 실행 중", [["Ready=False"], ["readiness 결과", "프로브 설정과 앱 상태", "wait"]]],
    ],
  },
};

function renderLessonDiagram(lessonId, escapeHtml) {
  const diagram = lessonDiagrams[lessonId];
  if (!diagram) return "";

  function steps(items) {
    return `<ol class="diagram-flow">${items.map(([label, detail, tone]) =>
      `<li class="diagram-step" data-tone="${tone || "base"}"><div>
        <strong>${escapeHtml(label)}</strong>${detail ? `<span>${escapeHtml(detail)}</span>` : ""}
      </div></li>`
    ).join("")}</ol>`;
  }

  function figureBody() {
    switch (diagram.type) {
      case "flow":
        return steps(diagram.steps);
      case "lanes":
        return `<dl class="diagram-lanes">${diagram.rows.map(([label, items]) =>
          `<div><dt>${escapeHtml(label)}</dt><dd>${steps(items)}</dd></div>`
        ).join("")}</dl>`;
      case "timeline":
        return `<ol class="diagram-timeline">${diagram.ticks.map(([label, detail, tone]) =>
          `<li data-tone="${tone || "base"}"><strong>${escapeHtml(label)}</strong><span>${escapeHtml(detail)}</span></li>`
        ).join("")}</ol>`;
      case "bars": {
        const max = Math.max(...diagram.rows.map(([, amount]) => amount));
        return `<dl class="diagram-bars">${diagram.rows.map(([label, amount, text, tone]) =>
          `<div><dt><code>${escapeHtml(label)}</code></dt><dd>
            <span class="diagram-bar-track" aria-hidden="true"><span data-tone="${tone}" style="width:${amount / max * 100}%"></span></span>
            <span>${escapeHtml(text)}</span>
          </dd></div>`
        ).join("")}</dl>`;
      }
      case "memory":
        return `<ol class="diagram-memory">${diagram.panels.map(({ label, rows }) => `
          <li><strong>${escapeHtml(label)}</strong>
            <dl>${rows.map(([reference, target, values, tone]) => `
              <div class="diagram-array-row"><dt><code>${escapeHtml(reference)}</code></dt>
                <dd><span class="diagram-pointer" aria-hidden="true">→</span>
                  <div><span>${escapeHtml(target)}</span>
                    <ol class="diagram-cells" data-tone="${tone}">${values.map(value => `<li>${escapeHtml(value)}</li>`).join("")}</ol>
                  </div>
                </dd></div>`).join("")}</dl>
          </li>`).join("")}</ol>`;
      default:
        return "";
    }
  }

  return `<figure class="lesson-diagram" aria-labelledby="diagram-${lessonId}">
    <figcaption id="diagram-${lessonId}">${escapeHtml(diagram.title)}</figcaption>
    ${figureBody()}
    ${diagram.note ? `<p class="diagram-note">${escapeHtml(diagram.note)}</p>` : ""}
  </figure>`;
}
