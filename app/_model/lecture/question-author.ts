/** 질문 작성자 프로필 색 번호. 같은 이름은 늘 같은 색이 되게 글자 코드 합으로 고른다. */
export const authorToneIndex = (name: string, toneCount: number) =>
  [...name].reduce((sum, char) => sum + char.codePointAt(0)!, 0) % toneCount;
