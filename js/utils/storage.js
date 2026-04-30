const PREFIX = 'grammarAlien_';

export const storage = {
  getBest(gameKey) {
    return parseInt(localStorage.getItem(`${PREFIX}best_${gameKey}`) || '0', 10);
  },
  setBest(gameKey, score) {
    const prev = this.getBest(gameKey);
    if (score > prev) {
      localStorage.setItem(`${PREFIX}best_${gameKey}`, score);
      return true; // new record
    }
    return false;
  },
  getNickname() {
    return localStorage.getItem(`${PREFIX}nickname`) || '';
  },
  setNickname(name) {
    localStorage.setItem(`${PREFIX}nickname`, name.trim().slice(0, 20));
  },
};
