/** 拼音选字时的回车和取消应交给输入法。部分浏览器在最后一次按键只保留 229。 */
export function isComposingKey(event: KeyboardEvent) {
  return event.isComposing || event.keyCode === 229;
}
