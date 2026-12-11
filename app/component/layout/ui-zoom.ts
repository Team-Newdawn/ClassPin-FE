/**
 * 강사 화면은 `html`의 CSS zoom으로 줄어든다(tokens.css). 마우스 좌표·getBoundingClientRect·innerWidth는
 * 화면 px이고 style의 px은 줄어들기 전 px이라, 화면 px을 style에 쓸 때는 이 값으로 나눈다.
 */
export const uiZoom = () => Number(getComputedStyle(document.documentElement).zoom) || 1;
