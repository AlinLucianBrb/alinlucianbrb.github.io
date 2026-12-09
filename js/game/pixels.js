/* One pixel size on the match screen (Dec 9). Scaled art goes wrong two ways: by a number that is not whole, its pixels come
   out different sizes (nearest filter) or blurred (smooth filter); and a picture drawn 2x next to one drawn 1x gives the
   scene two pixel sizes. So the board is drawn as one picture at 1:1, ART_PX art pixels per world px (80 a 40 px tile: the
   heroes' own size), every picture at its own pixel size, and that picture is scaled up to the screen by a whole number
   with hard edges (render.js). The camera zooms in those whole steps (camera.js). */
export const ART_PX = 2, PX = 1 / ART_PX;
/* k world px per art pixel, made a whole number of the board's pixels (at least one): art drawn bigger than 1:1 is drawn 2x
   or 3x, never 1.6x. */
export const snapK = k => PX * Math.max(1, Math.round(k * ART_PX));
/* A picture `native` art px across that was asked to be `size` world px across: the size it is drawn at. */
export const fitSize = (size, native) => native * snapK(size / native);
/* The whole number the board's picture is scaled up by to the screen's (device) pixels at zoom z, and back. */
export const scaleOf = (z, dpr = 1) => Math.max(1, Math.round(z * dpr / ART_PX));
export const zoomOf = (n, dpr = 1) => ART_PX * n / dpr;
