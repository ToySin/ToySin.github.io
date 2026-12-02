# GitHub Discussions 조회와 답글

브라우저에서는 [공개 Q&A](https://github.com/ToySin/ToySin.github.io/discussions/categories/q-a)와 개별 토론을 열어 본문, 댓글, 답글을 확인할 수 있다. GitHub 연동이나 CLI를 쓰는 환경에서는 저장소 `ToySin/ToySin.github.io`의 Discussions에 접근한다. 아래 예시는 인증된 `gh api graphql`을 사용한다. [GitHub Discussions GraphQL 문서](https://docs.github.com/en/graphql/guides/using-the-graphql-api-for-discussions)

## 최근 토론 찾기

```sh
gh api graphql --paginate -f query='
  query($endCursor: String) {
    repository(owner: "ToySin", name: "ToySin.github.io") {
      discussions(first: 30, after: $endCursor,
                  orderBy: {field: UPDATED_AT, direction: DESC}) {
        nodes { number title url updatedAt category { slug } }
        pageInfo { hasNextPage endCursor }
      }
    }
  }' --jq '.data.repository.discussions.nodes[]
    | select(.category.slug == "q-a" and (.title | startswith("Go × Kubernetes · ")))'
```

토론 URL이 주어진 경우에는 URL의 숫자를 `discussion_number`에 넣고 해당 토론을 바로 조회한다.

## 토론 본문과 댓글 읽기

```sh
gh api graphql --paginate -F number="$discussion_number" -f query='
  query($number: Int!, $endCursor: String) {
    repository(owner: "ToySin", name: "ToySin.github.io") {
      discussion(number: $number) {
        id number title url body
        comments(first: 30, after: $endCursor) {
          pageInfo { hasNextPage endCursor }
          nodes {
            id url body createdAt author { login }
            replies(first: 30) {
              totalCount
              nodes { id url body createdAt author { login } }
            }
          }
        }
      }
    }
  }' --jq '.data.repository.discussion'
```

토론을 조회하면 페이지마다 본문이 반복되고 최상위 댓글 목록만 이어진다. 답글의 `totalCount`가 30보다 크면 GitHub에서 해당 댓글의 나머지 답글을 열거나, GraphQL에서 `node(id: ...)`의 `DiscussionComment.replies`를 별도로 페이지네이션한다. 같은 토론에 여러 질문이 있을 수 있으므로 답변 대상의 댓글 URL과 `id`를 함께 보관한다.

## 요청받은 답변 게시

브라우저에서 대상 질문 댓글의 **Reply**를 사용한다. API로 게시할 때는 토론의 GraphQL `id`를 `discussion_id`, 질문 댓글의 GraphQL `id`를 `parent_comment_id`, 최종 마크다운 파일 경로를 `reply_file`에 넣는다. GitHub 토론 번호와 GraphQL 노드 ID는 각각 조회와 게시에 사용한다.

```sh
gh api graphql \
  -F discussionId="$discussion_id" \
  -F replyToId="$parent_comment_id" \
  -F body="@$reply_file" \
  -f query='
    mutation($discussionId: ID!, $replyToId: ID, $body: String!) {
      addDiscussionComment(input: {
        discussionId: $discussionId
        replyToId: $replyToId
        body: $body
      }) {
        comment { id url }
      }
    }' --jq '.data.addDiscussionComment.comment'
```

토론 본문에 답하는 경우에는 `-F replyToId=...`를 생략한다. 반환된 URL로 게시를 확인한다.
