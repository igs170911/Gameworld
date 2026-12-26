interface Tone {
  readonly pitch: number;
  readonly rate: number;
  /** 手機裡有好幾個聲音時，優先挑名字像這樣的 */
  readonly prefer: RegExp;
}

/** 依座位：阿舅低、阿嬤慢、表妹高 */
const TONES: Readonly<Record<number, Tone>> = {
  1: { pitch: 0.55, rate: 1.02, prefer: /yunjhe|yun-jhe|zhiwei|male(?!.*female)|男/i },
  2: { pitch: 0.8, rate: 0.82, prefer: /hsiaoyu|yating|meijia|mei-jia/i },
  3: { pitch: 1.45, rate: 1.12, prefer: /hsiaochen|hanhan|meijia|mei-jia/i },
};
/** 沒有聲音時，嘴巴一個字動多久（秒） */
const PER_WORD = 0.2;

/** 用手機內建的語音把話唸出來，所以不用下載音檔。沒有中文語音就只有泡泡 */
export class Voice {
  enabled = true;
  private readonly engine = 'speechSynthesis' in window ? window.speechSynthesis : null;

  /** iPhone 規定第一次出聲要在使用者點擊的當下 */
  unlock(): void {
    this.engine?.speak(new SpeechSynthesisUtterance(''));
  }

  hush(): void {
    this.engine?.cancel();
  }

  /** 說一句話；回傳大概會講幾秒，讓嘴巴跟著動 */
  say(seat: number, text: string): number {
    const tone = TONES[seat];
    const voice = tone && this.choose(tone);
    if (this.enabled && this.engine && voice) {
      const speech = new SpeechSynthesisUtterance(text);
      speech.voice = voice;
      speech.lang = voice.lang;
      speech.pitch = tone.pitch;
      speech.rate = tone.rate;
      this.engine.speak(speech);
    }
    return this.lengthOf(seat, text);
  }

  /** 這句話大概會講幾秒 */
  lengthOf(seat: number, text: string): number {
    return (text.length * PER_WORD) / (TONES[seat]?.rate ?? 1);
  }

  private choose(tone: Tone): SpeechSynthesisVoice | undefined {
    const voices = this.engine?.getVoices() ?? [];
    const taiwan = voices.filter((voice) => /^zh[-_](TW|Hant)/i.test(voice.lang));
    const chinese = taiwan.length > 0 ? taiwan : voices.filter((v) => v.lang.startsWith('zh'));
    return chinese.find((voice) => tone.prefer.test(voice.name)) ?? chinese[0];
  }
}
