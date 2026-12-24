export interface ScoreState {
  score: number;
  combo: number;
  words: number;
  letters: number;
}

export function createScore(): ScoreState {
  return { score: 0, combo: 0, words: 0, letters: 0 };
}

export function collectLetter(state: ScoreState): ScoreState {
  const combo = state.combo + 1;
  return {
    ...state,
    combo,
    letters: state.letters + 1,
    score: state.score + 10 + Math.min(20, combo * 2),
  };
}

export function completeWord(state: ScoreState, bonus = 50): ScoreState {
  return {
    ...state,
    words: state.words + 1,
    combo: state.combo + 1,
    score: state.score + bonus + state.combo * 5,
  };
}

export function breakCombo(state: ScoreState): ScoreState {
  return { ...state, combo: 0 };
}

export function masteryStars(timesCompleted: number, mistakes: number): number {
  if (timesCompleted <= 0) return 0;
  if (timesCompleted >= 3 && mistakes === 0) return 3;
  if (timesCompleted >= 2) return 2;
  return 1;
}
