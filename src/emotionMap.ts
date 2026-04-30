/** face-api.js expression labels → Andrei SVG + learning-support signal. */

export const ANDREI_BASE = '/assets/images/characters/andrei';

export type AndreiMapResult = {
  file: string;
  src: string;
  dominantModelExpression: string;
  topProbability: number;
  secondExpression: string;
  secondProbability: number;
  margin: number;
  /** True while timer should accumulate toward the help bubble (sad / confused, stable enough). */
  supportAccumulate: boolean;
};

const HAPPY_JOY = 0.78;
const HAPPY_PLEASED = 0.52;
const MARGIN_MIN = 0.09;
const SAD_STRONG = 0.42;

function sortedEntries(scores: Record<string, number>): [string, number][] {
  return Object.entries(scores).sort((a, b) => b[1] - a[1]);
}

/**
 * Maps raw expression probabilities to an Andrei asset and support-timer eligibility.
 */
export function mapExpressionsToAndrei(scores: Record<string, number>): AndreiMapResult {
  const sorted = sortedEntries(scores);
  const [top, second] = sorted;
  const dominant = top[0];
  const topP = top[1];
  const secondP = second[1];
  const margin = topP - secondP;
  const secondExpr = second[0];

  let file = 'andrei_neutral.svg';
  let confusedHeuristic = false;

  // Confused: surprised leads but neutral is still high (skeptical / uncertain).
  if (dominant === 'surprised' && secondExpr === 'neutral' && secondP > 0.22 && margin < 0.18) {
    file = 'andrei_confused.svg';
    confusedHeuristic = true;
  } else if (dominant === 'disgusted') {
    file = 'andrei_confused.svg';
  } else if (dominant === 'happy') {
    if (topP >= HAPPY_JOY) file = 'andrei_joy.svg';
    else if (topP >= HAPPY_PLEASED) file = 'andrei_pleased.svg';
    else file = 'andrei_happy.svg';
  } else if (dominant === 'sad') {
    file = 'andrei_sad.svg';
  } else if (dominant === 'angry') {
    file = topP >= 0.68 ? 'andrei_distressed.svg' : 'andrei_determined.svg';
  } else if (dominant === 'fearful') {
    file = 'andrei_distressed.svg';
  } else if (dominant === 'surprised') {
    file = 'andrei_surprised.svg';
  } else if (dominant === 'neutral') {
    file = 'andrei_neutral.svg';
  }

  const isSad = file === 'andrei_sad.svg';
  const isConfused = file === 'andrei_confused.svg';

  const supportAccumulate =
    (isSad && (margin >= MARGIN_MIN || topP >= SAD_STRONG)) ||
    (isConfused && (confusedHeuristic || dominant === 'disgusted' || margin >= MARGIN_MIN));

  return {
    file,
    src: `${ANDREI_BASE}/${file}`,
    dominantModelExpression: dominant,
    topProbability: topP,
    secondExpression: secondExpr,
    secondProbability: secondP,
    margin,
    supportAccumulate,
  };
}
