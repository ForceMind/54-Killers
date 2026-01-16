
// --- 1. 配置常量 ---
const SUITS = ['♠', '♥', '♣', '♦'];
const RANKS = {
    3:3, 4:4, 5:5, 6:6, 7:7, 8:8, 9:9, 10:10, 
    J:11, Q:12, K:13, A:14, 2:15, 
    '小王':16, '大王':17
};
const RANK_LABELS = {
    11:'J', 12:'Q', 13:'K', 14:'A', 15:'2', 16:'BJ', 17:'RJ'
};

const PATTERNS = {
    SINGLE:     { name: '单张',   dmg: 2,  cost: 1, min: 1 },
    PAIR:       { name: '对子',   dmg: 5,  cost: 2, min: 2 },
    TRIO:       { name: '三张',   dmg: 8,  cost: 3, min: 3 }, 
    TRIO_ONE:   { name: '三带一', dmg: 10, cost: 4, min: 4 }, 
    FULL_HOUSE: { name: '三带二', dmg: 14, cost: 5, min: 5 }, 
    STRAIGHT:   { name: '顺子',   dmg: 12, cost: 5, min: 5 },
    BOMB:       { name: '炸弹',   dmg: 25, cost: 4, min: 2 }  
};

const HEROES = [
    { id: 'berserker', name: '狂战士', desc: '对自己造成3点伤害，抽2张牌。', cost: 0, passive: false },
    { id: 'paladin',   name: '圣骑士', desc: '恢复5点生命值。', cost: 3, passive: false },
    { id: 'assassin',  name: '刺客',   desc: '本回合下一次攻击判定击穿时，强度视为+5。', cost: 2, passive: false },
    { id: 'archmage',  name: '大法师', desc: '立即获得2点法力 (每回合限1次)。', cost: 0, passive: false },
    { id: 'iron_guard',name: '铁甲卫', desc: '增加5点当前护盾值 (不改变强度)。', cost: 2, passive: false },
    { id: 'gambler',   name: '赌徒',   desc: '弃掉所有手牌，然后抽4张牌。', cost: 4, passive: false },
    { id: 'alchemist', name: '炼金术士',desc: '随机弃一张手牌，获得一张「2」。', cost: 3, passive: false },
    { id: 'weapon_master', name: '武器大师', desc: '【被动】「对子」造成的伤害提升至8点。', cost: 0, passive: true }
];
