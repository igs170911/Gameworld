import { BLUE, BROWN, GREEN, GREY, INK, MUSTARD, PINK, RED, WHITE } from './palette';
import { ball, both, eyes, line, oval, patch, shape, spot } from './svg';

export interface ZodiacArt {
  /** 牌面底色塊，讓人遠看也分得出來 */
  readonly field: string;
  readonly drawing: string;
}

const rat = [
  both(ball(22, 32, 18, GREY) + spot(23, 33, 10, PINK)),
  shape('M50 22C78 22 86 50 75 68C67 82 58 91 50 91C42 91 33 82 25 68C14 50 22 22 50 22Z', GREY),
  patch('M50 60C60 60 65 70 61 78C57 85 54 89 50 89C46 89 43 85 39 78C35 70 40 60 50 60Z', WHITE),
  eyes(36, 51, 6),
  both(line('M34 73L10 69M34 79L13 84', 2)),
  shape('M45 87H55V97H45Z', WHITE),
  ball(50, 78, 5.5, RED),
];

const ox = [
  both(
    shape('M32 30C12 32 4 18 9 3C14 16 24 18 38 19Z', WHITE) + oval(14, 45, [13, 7, -12], BROWN),
  ),
  shape('M50 17C76 17 80 36 76 56C74 78 66 92 50 92C34 92 26 78 24 56C20 36 24 17 50 17Z', BROWN),
  patch('M50 19C59 19 60 40 50 51C40 40 41 19 50 19Z', INK),
  oval(50, 77, [26, 16], WHITE),
  both(spot(40, 74, 4)),
  eyes(35, 50),
  line('M41 82C42 98 58 98 59 82', 4, RED),
];

const tiger = [
  both(ball(22, 27, 14, MUSTARD) + spot(23, 28, 7, WHITE)),
  oval(50, 55, [39, 36], MUSTARD),
  both(patch('M50 62C38 58 24 66 26 76C32 88 44 88 50 84Z', WHITE)),
  both(line('M12 49L25 53M13 62L25 62M19 75L28 70', 5)),
  line('M40 25H60M42 34H58M38 43H62M50 25V43', 4.5, RED),
  eyes(33, 54, 6),
  shape('M43 63H57L50 71Z', RED),
  line('M50 71V76C46 83 41 82 38 78M50 76C54 83 59 82 62 78'),
];

const rabbit = [
  both(
    oval(36, 27, [11, 25, -6], WHITE) + patch('M36 8C42 18 41 38 37 46C31 38 30 18 36 8Z', PINK),
  ),
  oval(50, 66, [33, 28], WHITE),
  both(spot(27, 75, 6, PINK)),
  eyes(36, 62, 5.5),
  shape('M45 82H55V93H45Z', WHITE),
  shape('M45 70H55L50 76Z', RED),
  line('M50 76V81M39 80C43 85 48 84 50 81C52 84 57 85 61 80'),
];

const dragon = [
  both(
    line('M36 28C30 18 26 14 22 4M29 15L14 14', 9) +
      line('M36 28C30 18 26 14 22 4M29 15L14 14', 4.5, MUSTARD),
  ),
  both(shape('M28 36L6 32L18 46L3 54L18 60L8 76L32 72Z', RED)),
  shape('M50 21C74 21 78 40 75 54C82 66 74 91 50 91C26 91 18 66 25 54C22 40 26 21 50 21Z', GREEN),
  both(shape('M36 82L41 95L47 84Z', WHITE)),
  oval(50, 73, [25, 13], MUSTARD),
  both(spot(39, 70, 4)),
  both(patch('M22 43C28 31 41 34 45 45C36 41 30 42 22 43Z', RED)),
  both(spot(35, 51, 7, WHITE)),
  eyes(36, 52, 4.5),
  both(line('M31 77C14 78 15 92 3 89', 4, RED)),
];

const snake = [
  oval(50, 83, [41, 13], GREEN),
  oval(50, 70, [32, 12], GREEN),
  shape('M37 66C34 52 36 42 38 32H62C64 42 66 52 63 66C58 72 42 72 37 66Z', GREEN),
  patch('M43 65C41 54 42 46 43 40H57C58 46 59 54 57 65C54 68 46 68 43 65Z', MUSTARD),
  both(line('M15 84L23 90M32 89L39 94M23 71L29 77', 4, MUSTARD)),
  line('M50 38V52M50 52L43 59M50 52L57 59', 3.5, RED),
  shape('M50 4C74 4 77 26 67 37C60 45 40 45 33 37C23 26 26 4 50 4Z', GREEN),
  both(shape('M31 13C36 8 44 12 44 19C38 22 32 20 31 13Z', WHITE)),
  eyes(38, 17, 3.6),
  line('M39 33C46 37 54 37 61 33'),
];

const horse = [
  both(shape('M33 26L25 3L47 17Z', BROWN)),
  shape(
    'M50 13C70 13 76 30 71 48C67 60 69 70 68 80C66 97 34 97 32 80C31 70 33 60 29 48C24 30 30 13 50 13Z',
    BROWN,
  ),
  patch('M50 30C57 30 57 52 54 70H46C43 52 43 30 50 30Z', WHITE),
  oval(50, 81, [19, 13], PINK),
  both(spot(42, 78, 3.5)),
  eyes(34, 42, 5.5),
  shape('M50 3C66 3 65 22 57 38C54 28 50 34 47 42C43 32 35 30 37 17C39 7 44 3 50 3Z', INK),
  line('M42 88C47 91 53 91 58 88'),
];

const goat = [
  both(
    line('M34 30C14 14 4 34 14 46C20 52 27 46 22 40', 12) +
      line('M34 30C14 14 4 34 14 46C20 52 27 46 22 40', 6.5, MUSTARD),
  ),
  both(oval(20, 60, [12, 6, 18], WHITE)),
  shape('M50 26C71 26 75 46 70 60C66 78 60 88 50 88C40 88 34 78 30 60C25 46 29 26 50 26Z', WHITE),
  [32, 44, 56, 68].map((x, i) => ball(x, i % 3 === 0 ? 34 : 25, 9, WHITE)).join(''),
  patch('M30 34H70L62 40H38Z', WHITE),
  both(spot(38, 55, 6.5, MUSTARD) + line('M34 55H42', 3.6)),
  shape('M42 84H58C57 93 53 98 50 99C47 98 43 93 42 84Z', GREY),
  line('M44 70L50 75L56 70M50 75V80'),
];

const monkey = [
  both(ball(14, 53, 12, BROWN) + spot(15, 53, 6, PINK)),
  ball(50, 50, 36, BROWN),
  shape(
    'M50 36C56 24 78 28 76 48C75 56 78 62 76 70C72 87 28 87 24 70C22 62 25 56 24 48C22 28 44 24 50 36Z',
    '#f3cd9b',
  ),
  eyes(38, 49, 5.5),
  both(spot(47, 60, 2)),
  both(spot(30, 63, 5, PINK)),
  line('M36 69C43 79 57 79 64 69', 3.5, RED),
  line('M43 14C46 4 54 4 58 9', 6, BROWN),
];

const rooster = [
  [34, 50, 66].map((x, i) => ball(x, i === 1 ? 14 : 21, 11, RED)).join(''),
  shape('M50 22C74 22 79 44 79 62C79 84 66 96 50 96C34 96 21 84 21 62C21 44 26 22 50 22Z', WHITE),
  both(oval(43, 80, [7, 12], RED)),
  both(patch('M24 72L36 78L26 82L38 88L32 90C26 86 24 80 24 72Z', BLUE)),
  eyes(35, 46, 5.5),
  shape('M50 45L67 58L50 71L33 58Z', MUSTARD),
  line('M35 58H65'),
];

const dog = [
  oval(50, 54, [33, 34], MUSTARD),
  patch(
    'M50 22C54 22 56 40 58 52C66 58 72 68 68 75C62 87 38 87 32 75C28 68 34 58 42 52C44 40 46 22 50 22Z',
    WHITE,
  ),
  both(shape('M31 22C10 17 2 40 8 62C10 70 20 70 23 60C26 48 31 38 40 27Z', BROWN)),
  eyes(34, 50, 5.5),
  shape('M43 77H57V88C56 98 44 98 43 88Z', RED),
  shape('M41 62C44 57 56 57 59 62C58 69 53 71 50 71C47 71 42 69 41 62Z', INK),
  line('M50 70V77M34 75C41 82 47 80 50 77C53 80 59 82 66 75'),
];

const pig = [
  both(shape('M16 15C32 13 43 22 45 32L22 47C13 38 12 25 16 15Z', PINK)),
  both(patch('M22 22C30 21 36 26 37 31L25 39C20 34 20 27 22 22Z', RED)),
  oval(50, 58, [38, 33], PINK),
  eyes(33, 50, 5.5),
  oval(50, 66, [17, 12], '#dd6f5f'),
  both(spot(43.5, 66, 3.8)),
  line('M39 83C46 88 54 88 61 83'),
];

const art = (field: string, parts: string[]): ZodiacArt => ({ field, drawing: parts.join('') });

/** 順序跟規則的 ZODIAC 一樣：鼠牛虎兔龍蛇馬羊猴雞狗豬 */
export const ZODIAC_ART: readonly ZodiacArt[] = [
  art(MUSTARD, rat),
  art('#8fbcc4', ox),
  art('#7fae7c', tiger),
  art('#df6a55', rabbit),
  art('#f0c95f', dragon),
  art('#e9a07c', snake),
  art('#9cc9a4', horse),
  art('#5f93ad', goat),
  art('#e8b84a', monkey),
  art('#6fa58c', rooster),
  art('#7c9fc0', dog),
  art('#c9d08a', pig),
];
