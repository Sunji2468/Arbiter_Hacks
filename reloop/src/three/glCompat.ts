/**
 * expo-gl compatibility for three.js: expo-gl rejects some WebGL-only pixelStorei flags
 * (premultiply alpha, colorspace conversion) that three.js sets on texture upload. Ignore those.
 */
export function patchGL(gl: any) {
  if (gl.__reloopPatched) return;
  gl.__reloopPatched = true;
  const pixelStorei = gl.pixelStorei.bind(gl);
  gl.pixelStorei = (p: number, v: any) => { if (p === gl.UNPACK_FLIP_Y_WEBGL || p === gl.UNPACK_ALIGNMENT) pixelStorei(p, v); };
}
