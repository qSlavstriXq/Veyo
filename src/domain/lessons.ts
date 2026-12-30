export const lessons = [
  {
    subject: 'physics',
    q: [
      'Тележка стартует из покоя с постоянным ускорением 2 м/с². Сколько метров она пройдёт за 3 секунды?',
      'A cart starts at rest with constant acceleration 2 m/s². How many metres does it travel in 3 seconds?',
    ],
    answer: '9',
    why: [
      'Из покоя при постоянном ускорении путь равен at²/2. Подставляем 2 × 3² / 2 = 9 м.',
      'From rest at constant acceleration, distance is at²/2. Here 2 × 3² / 2 = 9 m.',
    ],
  },
  {
    subject: 'physics',
    q: [
      'На тело массой 4 кг действует равнодействующая сила 12 Н. Найдите ускорение в м/с².',
      'A net force of 12 N acts on a 4 kg object. Find its acceleration in m/s².',
    ],
    answer: '3',
    why: [
      'По второму закону Ньютона a = F / m = 12 / 4 = 3 м/с².',
      'Newton’s second law gives a = F / m = 12 / 4 = 3 m/s².',
    ],
  },
  {
    subject: 'math',
    q: [
      'Найдите больший корень уравнения x² − 9x + 14 = 0.',
      'Find the larger root of x² − 9x + 14 = 0.',
    ],
    answer: '7',
    why: [
      'Разложите на множители (x − 2)(x − 7). Из двух корней больше 7.',
      'Factor as (x − 2)(x − 7). The larger root is 7.',
    ],
  },
  {
    subject: 'math',
    q: [
      'Найдите производную f(x) = x³ − 2x в точке x = 2.',
      'Evaluate the derivative of f(x) = x³ − 2x at x = 2.',
    ],
    answer: '10',
    why: [
      'Производная равна 3x² − 2. При x = 2 получаем 12 − 2 = 10.',
      'The derivative is 3x² − 2. At x = 2 this gives 12 − 2 = 10.',
    ],
  },
  {
    subject: 'computing',
    q: [
      'Переведите двоичное число 10110 в десятичную систему.',
      'Convert binary 10110 to decimal.',
    ],
    answer: '22',
    why: [
      'Сложите веса ненулевых разрядов. 16 + 4 + 2 = 22.',
      'Add the nonzero place values. 16 + 4 + 2 = 22.',
    ],
  },
  {
    subject: 'computing',
    q: [
      'Сколько разных последовательностей длины 5 можно составить из нулей и единиц?',
      'How many distinct binary sequences of length 5 are there?',
    ],
    answer: '32',
    why: [
      'Для каждой позиции есть два варианта. Всего 2⁵ = 32.',
      'There are two choices per position, giving 2⁵ = 32.',
    ],
  },
  {
    subject: 'russian',
    q: [
      'Вставьте пропущенную букву в слове «пр..коснуться».',
      'Supply the missing letter in «пр..коснуться».',
    ],
    answer: 'и',
    why: [
      'Приставка при- здесь обозначает неполноту действия. Правильно «прикоснуться».',
      'The prefix при- suggests a brief contact. The spelling is «прикоснуться».',
    ],
  },
  {
    subject: 'russian',
    q: [
      'Сколько запятых нужно в предложении «Когда стемнело мы развели костёр и поставили палатку»?',
      'How many commas are needed in «Когда стемнело мы развели костёр и поставили палатку»?',
    ],
    answer: '1',
    why: [
      'Отделите придаточное времени после «стемнело». Однородные сказуемые связаны одиночным союзом «и».',
      'A comma after «стемнело» separates the time clause. The two predicates share a single conjunction.',
    ],
  },
]
export function correct(index: number, answer: string) {
  const expected = lessons[index]?.answer
  if (!expected) return false
  const value = answer.trim().toLowerCase().replace(',', '.')
  return value === expected || (/^\d+(\.0+)?$/.test(value) && Number(value) === Number(expected))
}
