// --- 2. 核心工具类 ---

class Card {
    constructor(rankVal, suit) {
        this.value = rankVal;
        this.suit = suit;
        this.id = Math.random().toString(36).substr(2, 9);
    }

    get label() {
        if (this.value >= 16) return this.value === 16 ? '小王' : '大王';
        return RANK_LABELS[this.value] || this.value;
    }

    get isRed() {
        return this.suit === '♥' || this.suit === '♦' || this.value === 17;
    }
}

class Deck {
    constructor(game) {
        this.game = game;
        this.cards = [];
        this.init();
    }

    init() {
        for (let val = 3; val <= 15; val++) {
            for (let suit of SUITS) {
                this.cards.push(new Card(val, suit));
            }
        }
        this.cards.push(new Card(16, 'BJ')); 
        this.cards.push(new Card(17, 'RJ'));
        this.shuffle();
    }

    shuffle() {
        if (!this.cards.length) return;
        for (let i = this.cards.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
        }
    }

    draw(count) {
        const drawn = [];
        for (let i = 0; i < count; i++) {
            if (this.cards.length === 0) {
                if (this.game.discardPile.length > 0) {
                    this.reshuffleDiscard();
                } else {
                    this.game.log("【系统】无牌可抽!", "log-sys");
                    break;
                }
            }
            if (this.cards.length > 0) {
                drawn.push(this.cards.shift());
            }
        }
        return drawn;
    }

    reshuffleDiscard() {
        if (this.game.discardPile.length === 0) return;
        this.game.log("【系统】牌库抽干，洗入弃牌堆...", "log-sys");
        this.cards = [...this.game.discardPile];
        this.game.discardPile = [];
        this.shuffle();
    }
}

class PatternMatcher {
    static getHandType(cards) {
        if (!cards.length) return null;
        const sorted = [...cards].sort((a, b) => b.value - a.value);
        const len = sorted.length;
        const values = sorted.map(c => c.value);
        const counts = {};
        values.forEach(v => counts[v] = (counts[v] || 0) + 1);
        const uniqueVals = Object.keys(counts).map(Number).sort((a,b)=>b-a);
        
        // Single
        if (len === 1) return { type: 'SINGLE', max: sorted[0].value };
        
        // Pair / Bomb (2 Jokers)
        if (len === 2) {
            if (values[0] >= 16 && values[1] >= 16) return { type: 'BOMB', max: 17 };
            if (values[0] === values[1]) return { type: 'PAIR', max: sorted[0].value };
        }
        
        // Trio
        if (len === 3) {
            if (uniqueVals.length === 1) return { type: 'TRIO', max: sorted[0].value };
        }

        // Bomb (4)
        if (len === 4 && uniqueVals.length === 1) return { type: 'BOMB', max: sorted[0].value };

        // Trio + 1
        if (len === 4) {
            const trioVal = uniqueVals.find(v => counts[v] === 3);
            if (trioVal) return { type: 'TRIO_ONE', max: trioVal };
        }

        // Full House (3 + 2)
        if (len === 5) {
            const trioVal = uniqueVals.find(v => counts[v] === 3);
            const pairVal = uniqueVals.find(v => counts[v] === 2);
            if (trioVal && pairVal) return { type: 'FULL_HOUSE', max: trioVal };
        }

        // Straight (5+)
        if (len >= 5) {
            if (sorted[0].value > 14) return null; // No 2 or Jokers in straight
            if (uniqueVals.length !== len) return null; // Must be unique
            if (values[0] - values[len-1] === len - 1) {
                return { type: 'STRAIGHT', max: values[0] };
            }
        }

        return null;
    }
}
