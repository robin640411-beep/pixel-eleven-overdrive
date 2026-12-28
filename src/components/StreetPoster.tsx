import { useEffect, useRef } from 'react';

// A single low-resolution print. All of the poster art, including the skyline,
// is drawn locally so the title screen works without a network connection.
export function StreetPoster() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (ctx) paint(ctx);
  }, []);
  return <canvas className="street-poster" ref={ref} width={512} height={300} aria-hidden="true" />;
}

function paint(ctx: CanvasRenderingContext2D) {
  const ink = '#130e2a';
  const box = (color: string, x: number, y: number, w = 1, h = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const fill = (color: string, shape: string, outline = 0) => {
    const path = new Path2D(shape);
    ctx.fillStyle = color;
    if (outline) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = outline;
      ctx.stroke(path);
    }
    ctx.fill(path);
  };
  const line = (color: string, width: number, shape: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(new Path2D(shape));
  };
  const circle = (color: string, x: number, y: number, r: number) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };

  let seed = 438;
  function rand(max: number) {
    seed = (seed * 16807) % 2147483647;
    return Math.floor((seed / 2147483647) * max);
  }

  const sky = ctx.createLinearGradient(0, 0, 0, 260);
  sky.addColorStop(0, '#101339');
  sky.addColorStop(.22, '#563a83');
  sky.addColorStop(.43, '#e25d83');
  sky.addColorStop(.65, '#ffa052');
  sky.addColorStop(1, '#ff4b51');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 300);
  const glow = ctx.createRadialGradient(366, 136, 52, 366, 136, 162);
  glow.addColorStop(0, '#ffb95c');
  glow.addColorStop(.4, '#ff794244');
  glow.addColorStop(1, '#ff583900');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 512, 240);

  for (let i = 0; i < 82; i++) {
    const x = rand(512), y = rand(86);
    box('#fff3bba8', x, y);
    if (i % 11 === 0) {
      box('#ffeffdaa', x - 1, y, 3);
      box('#ffeffddd', x, y - 2, 1, 5);
    }
  }
  circle('#fff49c', 366, 136, 62);
  for (let i = 0; i < 7; i++) box('#ffad61', 303, 142 + i * 8, 126, 1 + Math.floor(i / 2));

  // Layered clouds and backlit edges
  for (const [x, y] of [[202, 74], [253, 116], [290, 137], [432, 99], [413, 48], [234, 36], [357, 154]]) {
    for (let i = 0; i < 20; i++) {
      const px = x + rand(44), py = y - rand(12), w = 14 + rand(46);
      box(y < 65 ? '#694080' : '#f28178', px, py, w, y - py + 2);
      box(y < 65 ? '#9e548c' : '#ffc06f', px, py - 1, w, 1);
    }
    box(y < 65 ? '#d86782' : '#ffd580', x - 25, y + 6, 42);
    box('#ffe199', x + 23, y + 4, 51);
  }

  for (let layer = 0; layer < 3; layer++) {
    const palette = ['#a54772', '#512e68', '#231e49'];
    for (let x = 0; x < 512;) {
      const w = 9 + rand(14) + layer * 4;
      const y = 124 + 23 * layer + rand(40) + Math.max(0, 29 - Math.floor(Math.abs(352 - x) / 3));
      const edge = x < 353 ? x + w - 1 : x;
      box(palette[layer], x, y, w, 258 - y);
      box(palette[layer], x + 2, y - 4, w - 8, 5);
      if (rand(2)) {
        box(palette[layer], x + 5, y - 13, 1, 10);
        box('#ff9992', x + 5, y - 14);
      }
      box('#ff9d73', edge, y, 1, 7 + rand(16));
      for (let j = y + 3; j < 235; j += 4) {
        for (let k = x + 2; k < x + w - 2; k += 4) {
          if (rand(4) === 0) box(rand(3) ? '#ffae68' : '#700f43', k, j, 2, 1 + rand(2));
        }
      }
      x += w;
    }
  }

  // Floodlights, perimeter fence, and the court below
  line('#1c193a', 1, 'M180 51 Q227 101 285 92 M182 72 Q253 110 285 92');
  box('#1a1a37', 284, 89, 3, 128);
  box('#16142c', 269, 87, 31, 9);
  for (let i = 0; i < 7; i++) {
    box('#ffd387', 271 + 4 * i, 88, 3, 6);
    box('#fffbe3', 271 + 4 * i, 89, 2, 4);
  }
  box('#0e1028', 0, 205, 512, 2);
  for (let x = 0; x < 512; x += 48) box('#0e1028', x, 201, 2, 43);
  for (let x = 0; x < 550; x += 6) {
    line('#120d2dc9', .7, `M${x} 206l-28 36 M${x - 36} 206l28 36`);
  }
  box('#121329', 0, 233, 512, 12);
  box('#f28e5d', 221, 233, 291);
  box('#211c40', 0, 245, 512, 55);
  fill('#5f3056', 'M180 245H512V284L379 277L173 295Z');
  fill('#a8485b', 'M335 245H467L512 271H433L365 262H288Z');
  for (let i = 0; i < 140; i++) {
    const x = 263 + rand(249), y = 245 + rand(34);
    box(i % 3 ? '#250d3280' : '#f5806988', x, y, rand(32));
  }
  line('#f3a375', 1.4, 'M241 247H512M397 247L247 298M377 253H467L512 266M317 274Q253 259 373 254');
  fill('#13132c', 'M402 250L512 269V286L410 255Z');
  box('#e2725e', 341, 252, 29);

  // Backboard, steel support and knotted net
  line(ink, 9, 'M478 247V87L447 72M478 119L449 89');
  line('#5c4568', 2, 'M481 246V88L447 72M479 113L449 85');
  box(ink, 463, 241, 33, 7);
  box('#aa4b57', 463, 241, 33, 2);
  fill('#1e163b', 'M443 53L485 34L490 37L493 92L451 104L445 100Z', 2);
  fill('#ffdca2', 'M443 53L484 35L487 89L445 100Z');
  fill('#8c5381', 'M446 55L481 40L484 87L448 96Z');
  fill('#ffca9c', 'M450 68L471 60L473 87L451 93Z');
  fill('#b65d77', 'M453 70L468 64L470 85L454 89Z');
  fill('#421832', 'M445 90L462 85L463 92L446 97Z');
  for (let x = 0; x < 5; x++) {
    line('#4f2144', 1.8, `M${410 + x * 7} 94l${9 - x} 13l-3 10M${419 + x * 7} 94l${-5 - x} 13l4 10`);
    line('#fff0c7', 1.1, `M${410 + x * 7} 94l${9 - x} 13l-3 10M${419 + x * 7} 94l${-5 - x} 13l4 10`);
  }
  line('#fbf3be', 1.7, 'M413 102Q429 106 444 102M416 114Q427 117 440 114');
  line(ink, 5, 'M406 92H457');
  line('#ff4e30', 3, 'M406 92H457');
  box('#ffdb74', 406, 90, 43);

  // Gold speed lines behind the player
  for (let i = 0; i < 52; i++) {
    const x = 215 + rand(148), y = 208 - Math.floor((x - 215) * .74) + rand(45);
    const size = rand(9) + 1;
    line(i % 2 ? '#ff7844' : '#ffe294', i % 5 === 0 ? 2 : 1, `M${x} ${y}l${size} -${Math.ceil(size * .59)}`);
  }

  // MAYA in the air, seen from the back
  const skin = '#c65648', light = '#ff9961', rim = '#fff490';
  const red = '#ee2542', shadow = '#811443', white = '#fff0c4';
  // Extended arm and fingertips
  fill(skin, 'M341 120L331 138L317 145L303 154L282 160L276 164L266 165L272 161L264 162L273 157L269 156L281 155L301 144L323 125L334 120Z', 3);
  fill('#621c3e', 'M338 131L302 153L280 159L305 148L328 128Z');
  line(light, 2, 'M283 154L301 145L318 130L330 123');
  fill(white, 'M282 154L290 151L293 158L285 160Z', 1);

  // Back leg
  fill(skin, 'M315 165L322 186L286 206L278 209L270 207L235 190L239 179L274 191L293 172Z', 4);
  fill('#68203e', 'M284 188L304 172L314 181L283 205L276 207L243 191L249 187L276 196Z');
  fill(light, 'M242 181L274 191L267 193L250 186L242 184Z');
  fill(white, 'M241 178L255 183L249 197L234 190Z', 2);
  fill('#bc7896', 'M240 182L251 187L248 196L236 190Z');
  line(ink, 2, 'M250 182L245 193M246 181L241 192');
  fill(red, 'M239 175L243 181L237 193L230 195L228 206L223 212L215 211L217 193L226 179L230 176Z', 3);
  fill('#ff9f32', 'M229 177L233 183L219 207L218 194Z');
  fill(white, 'M228 176L232 175L222 193L218 211L214 211L216 193Z');
  fill(ink, 'M238 183L230 187L223 202L228 199L232 193L239 190Z');

  // Raised thigh, front leg and shoe
  fill(skin, 'M329 158L366 149L376 148L381 155L390 188L381 193L366 168L343 181Z', 4);
  fill('#681a3d', 'M342 175L368 162L381 187L377 187L366 168L344 180Z');
  fill(light, 'M346 156L374 149L380 157L388 183L379 170L371 154L355 160Z');
  line(rim, 1.5, 'M363 151L375 149L380 155');
  fill(white, 'M372 181L385 174L392 188L380 194Z', 2);
  fill('#ad6788', 'M374 183L387 181L390 188L380 193Z');
  line(ink, 2, 'M374 184L386 178M376 188L388 182');
  fill(red, 'M377 192L390 184L401 187L410 185L416 190L415 196L382 202L379 201Z', 3);
  fill(ink, 'M389 187L393 192L410 188L411 191L389 197L383 192Z');
  fill(white, 'M379 199L415 192L415 196L381 203Z');
  line('#ffb03a', 2.5, 'M386 195L399 191M402 188L409 187');

  // Shorts
  fill('#211634', 'M307 149L347 153L359 150L361 174L338 186L326 184L310 197L285 178L302 161Z', 4);
  fill('#48204c', 'M347 157L355 155L351 173L325 180L335 169L344 163L325 170Z');
  fill('#472044', 'M308 158L321 168L305 165L295 176L314 183L313 192L289 178Z');
  line(red, 3, 'M287 178L309 194L313 190M359 151L360 174L354 177');
  line('#ff9c3a', 2, 'M290 176L311 191M356 152L357 174');

  // Ponytail
  fill('#57133f', 'M347 97L330 83L317 80L300 88L288 87L300 94L290 97L316 99L303 106L324 102L340 107Z', 3);
  fill(red, 'M341 95L329 85L316 82L302 88L292 88L307 92L320 88Z');
  fill('#b02048', 'M340 101L317 91L297 96L326 96L310 103L330 100Z');
  line('#ffae42', 2, 'M307 86L317 82L329 85L338 92');
  line(rim, 2, 'M337 101L343 93');

  // Head in profile
  fill(skin, 'M348 107L356 93L367 95L369 103L373 108L369 109L368 115L361 114L358 123L341 120Z', 3);
  fill(light, 'M359 101L367 98L369 104L372 108L368 109L367 114L358 111Z');
  fill(ink, 'M363 103L368 101L367 105L365 105Z');
  box('#ee2845', 362, 107, 4, 2);
  fill('#70123e', 'M340 108L340 96L348 87L359 84L368 87L376 84L371 93L375 95L363 100L359 107L354 105L353 113L343 117L346 110Z', 3);
  fill(red, 'M341 99L344 92L353 87L361 86L370 89L374 86L371 92L361 96L365 91L354 96L355 91Z');
  line('#ff9944', 2, 'M347 90L358 85L367 88L374 86');
  fill('#361439', 'M341 105L346 99L344 108L353 98L352 106L361 99L355 106L351 112L344 116L347 108Z');
  fill('#ffbc42', 'M341 100L365 96L368 99L343 103Z');

  // Shooting arm
  fill(skin, 'M354 124L361 112L379 97L394 75L397 66L401 60L408 67L404 79L391 105L366 133Z', 4);
  fill('#872445', 'M368 122L387 101L400 78L403 78L391 105L368 131Z');
  fill(light, 'M361 115L381 96L394 75L399 74L386 98L377 109Z');
  line(rim, 1.5, 'M371 106L382 95L393 78');
  fill(white, 'M391 79L395 71L405 76L402 85Z', 2);
  fill(red, 'M393 77L395 74L404 78L403 81Z');

  // Jersey, trim and number
  fill(shadow, 'M331 121L346 114L351 119L359 118L362 114L369 116L370 128L351 151L350 161L316 166L300 156L310 154L308 149L317 148L320 130L320 126Z', 4);
  fill(red, 'M332 122L344 116L352 122L358 121L363 116L366 117L366 128L343 151L343 157L316 160L307 156L322 151L315 150L323 145L325 129Z');
  fill('#ff6139', 'M341 117L330 125L324 146L325 128Z M365 119L366 128L345 149L354 130Z M341 155L320 158L346 151Z');
  line('#ffbe43', 2.5, 'M346 115Q351 125 361 116M329 122L323 130L318 147M365 115Q361 130 367 132');
  fill('#ffc333', 'M313 161L336 159L314 165L305 159Z');
  fill(ink, 'M355 139L343 150L332 153L349 144Z');
  ctx.save();
  ctx.transform(1, -.1, -.25, 1, 335, 128);
  for (const x of [0, 11]) {
    fill(white, `M${x} 3l4 -3h3v18h-5V6l-2 1Z`, 1.8);
  }
  ctx.restore();

  // Ball, hands and reflections
  circle(ink, 413, 57, 16);
  circle('#ca392e', 413, 57, 14);
  circle('#ff8032', 416, 54, 11);
  fill('#ffc642', 'M406 47L413 43L420 45L425 50L413 47L408 50Z');
  line(ink, 1.8, 'M400 50Q415 55 426 65M407 71Q417 64 421 45M402 67Q417 63 415 43M416 71Q424 61 427 57');
  fill(light, 'M397 67L395 62L396 53L399 52L399 60L404 64L411 65L414 68L405 73L401 73Z', 2);
  line(skin, 1.4, 'M397 60L405 68L411 67M400 68L405 70');
  for (const [x, y] of [[386, 52], [440, 44], [408, 30], [341, 72], [311, 113], [406, 152], [292, 131]]) {
    box('#fff7b4', x - 2, y, 5);
    box('#fff7b4', x, y - 4, 1, 9);
  }
}
