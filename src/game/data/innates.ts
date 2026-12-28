import type { InnateEffectKey, InnateTalent, PlayerData } from '../types';

export function innateStarsForLevel(lv: number): 1 | 2 | 3 {
  return lv >= 6 ? 3 : lv >= 3 ? 2 : 1;
}

export function starLabel(stars: 1 | 2 | 3): string {
  return '★'.repeat(stars) + '☆'.repeat(3 - stars);
}

export function innateDescForStars(t: InnateTalent, stars: 1 | 2 | 3): string {
  return stars === 3 ? t.desc3 : stars === 2 ? t.desc2 : t.desc1;
}

// ============================================================
// Hand-crafted UNIQUE Innate Talents for ALL 27 Playable Stars + 5 District Bosses!
// Every single player has a one-of-a-kind Active or Passive Innate Talent
// scaling ★☆☆ (Lv.1) -> ★★☆ (Lv.3) -> ★★★ (Lv.6)!
// ============================================================

const BESPOKE_INNATES: Record<string, InnateTalent> = {
  // ---- 赤炎暴扣幫 (3 Starters) ----
  bd_pg: {
    id: 'inn_bd_pg', name: '閃電第一步', kind: 'active', effect: 'first_step_burst', color: '#facc15', icon: '⚡',
    desc1: '持球快攻速度 +10%，晃過防守者機率提升',
    desc2: '持球快攻速度 +16%，空接妙傳與變向冷卻縮短',
    desc3: '持球快攻速度 +22%，過人必發電光衝刺並 +8 氣勢！',
  },
  bd_wg: {
    id: 'inn_bd_wg', name: '赤炎飛翼', kind: 'active', effect: 'sky_fire_dunk', color: '#ff4d2e', icon: '🔥',
    desc1: '起跳灌籃距離加大，暴扣額外 +5 氣勢',
    desc2: '灌籃抗封蓋提升，暴扣額外 +9 氣勢並更快進入火焰',
    desc3: '連進 2 球即刻 ON FIRE，飛身暴扣幾乎無法被蓋！',
  },
  bd_bg: {
    id: 'inn_bd_bg', name: '鐵壁重錘', kind: 'passive', effect: 'fortress_putback', color: '#f97316', icon: '🧱',
    desc1: '籃板爭搶範圍 +8px，禁區干擾對手命中 -6%',
    desc2: '籃板範圍 +12px，進攻板 65% 直接霸王補扣',
    desc3: '籃板範圍 +16px，進攻板必發補扣且禁區干擾 -14%！',
  },

  // ---- 霓虹三分團 (3 Starters) ----
  ns_pg: {
    id: 'inn_ns_pg', name: '新星超遠雷達', kind: 'active', effect: 'deep_nova_range', color: '#a855f7', icon: '🌌',
    desc1: '三分射程擴大 +35px，外線命中率 +6%',
    desc2: '三分射程擴大 +65px，外線命中率 +11%',
    desc3: '過半場隨拔隨射！外線命中率 +16% 並額外 +6 氣勢！',
  },
  ns_wg: {
    id: 'inn_ns_wg', name: '雷射鎖定眼', kind: 'passive', effect: 'laser_quick_catch', color: '#22c55e', icon: '🎯',
    desc1: '接球瞬射命中率 +8%，無球跑位加速',
    desc2: '接球瞬射命中率 +14%，無視一半防守干擾',
    desc3: '接球瞬射命中率 +20%，空心進球全隊回復體力！',
  },
  ns_bg: {
    id: 'inn_ns_bg', name: '泰坦策應網', kind: 'passive', effect: 'court_vision_web', color: '#38bdf8', icon: '🕸️',
    desc1: '傳球視野擴張，接球隊友下次出手命中 +6%',
    desc2: '接球隊友命中 +11%，雙人技觸發機率提升',
    desc3: '接球隊友命中 +16%，助攻必額外 +8 隊伍氣勢！',
  },

  // ---- 幻影街球手 (3 Starters) ----
  ph_pg: {
    id: 'inn_ph_pg', name: '毒蛇雙重咬擊', kind: 'active', effect: 'viper_venom_cross', color: '#22d3ee', icon: '🐍',
    desc1: '花式過人機率 +25%，晃倒時間延長',
    desc2: '過人機率 +40%，抄截成功額外加速衝框',
    desc3: '過人機率 +60%，晃倒對手時直接重置自身特技冷卻！',
  },
  ph_wg: {
    id: 'inn_ph_wg', name: '黑曼巴讀秒', kind: 'passive', effect: 'mamba_clutch_zone', color: '#eab308', icon: '👑',
    desc1: '後仰中投極難被蓋，關鍵時刻投射 +8%',
    desc2: '最後 45 秒或 16 分後全能力 +14%，後仰命中大增',
    desc3: '關鍵時刻全能力 +22%，讀秒後仰幾乎百發百中！',
  },
  ph_bg: {
    id: 'inn_ph_bg', name: '柴油碎框威壓', kind: 'active', effect: 'diesel_rim_wreck', color: '#ef4444', icon: '💥',
    desc1: '近框強起抗蓋率提升，灌籃震開貼身防守者',
    desc2: '灌籃範圍震飛禁區所有防守者，扣籃能力 +8',
    desc3: '無解隔人砸框！落地震飛全禁區並扣減對手氣勢！',
  },

  // ---- 18 Recruitable Free Agents & Legends ----
  bd_b1: {
    id: 'inn_bd_b1', name: '空心零秒扳機', kind: 'passive', effect: 'laser_quick_catch', color: '#facc15', icon: '✨',
    desc1: '接球三分出手命中 +9%', desc2: '接球三分命中 +15% 且快速拉開空檔', desc3: '接球三分命中 +22%，外線刷網點燃全隊！',
  },
  bd_b2: {
    id: 'inn_bd_b2', name: '紅髮籃板宣言', kind: 'passive', effect: 'glass_vacuum', color: '#dc2626', icon: '🏀',
    desc1: '籃板爭搶範圍 +10px，彈跳更積極', desc2: '籃板範圍 +16px，進攻籃板高機率補扣', desc3: '制霸天際！籃板範圍 +22px 且抓板直接 +10 氣勢！',
  },
  ns_b1: {
    id: 'inn_ns_b1', name: '疾風幻影步', kind: 'active', effect: 'euro_illusion', color: '#ec4899', icon: '💨',
    desc1: '突破歐洲步更流暢，切入抗干擾', desc2: '切入速度 +16%，歐洲步晃倒機率大增', desc3: '鬼魅殘影撕裂防線！切入無視 50% 封蓋機率！',
  },
  ns_b2: {
    id: 'inn_ns_b2', name: '蒼穹禁飛結界', kind: 'active', effect: 'swat_dominion', color: '#38bdf8', icon: '🛡️',
    desc1: '火鍋封蓋範圍 +6px，封蓋機率 +10%', desc2: '火鍋範圍 +10px，機率 +18% 並 +10 氣勢', desc3: '蒼穹領域展開！火鍋機率 +28% 並大幅震懾對手！',
  },
  ph_b1: {
    id: 'inn_ph_b1', name: '白巧手肘魔術', kind: 'active', effect: 'alley_architect', color: '#38bdf8', icon: '🎩',
    desc1: '華麗妙傳發動機率大增，接球者命中 +7%', desc2: '雙人技與空接頻率暴漲，接球者命中 +12%', desc3: '全場魔術秀！妙傳使接球者命中 +18% 且雙人技常駐！',
  },
  ph_b2: {
    id: 'inn_ph_b2', name: '神盾鎖喉領域', kind: 'passive', effect: 'iron_stamina_wall', color: '#10b981', icon: '⚔️',
    desc1: '貼防干擾對手命中 -8%，體力不易下滑', desc2: '貼防干擾 -14%，抄截與封蓋全面強化', desc3: '鐵血鎖死！對手命中 -20% 且全場體力近乎無限！',
  },
  leg_air: {
    id: 'inn_leg_air', name: '滯空神話之翼', kind: 'active', effect: 'mamba_clutch_zone', color: '#ef4444', icon: '🕊️',
    desc1: '後仰與灌籃雙修強化 +8%', desc2: '關鍵時刻全屬性 +16%，滯空美技無懼封蓋', desc3: '飛人降臨！關鍵時刻 +25% 命中且連進 2 球即燃燒！',
  },
  leg_diana: {
    id: 'inn_leg_diana', name: '女帝絕殺指令', kind: 'passive', effect: 'deep_nova_range', color: '#f97316', icon: '👑',
    desc1: '超遠射程與關鍵三分命中 +8%', desc2: '遠射程 +65px，關鍵球命中 +15%', desc3: '女帝降臨！超遠絕殺三分 +22% 並瞬間引爆氣勢！',
  },
  leg_aja: {
    id: 'inn_leg_aja', name: '女皇雙向統治', kind: 'active', effect: 'swat_dominion', color: '#f43f5e', icon: '👸',
    desc1: '火鍋與籃板範圍加大，攻防均衡強化', desc2: '蓋鍋機率 +20%，抓板快速推反擊', desc3: '攻防女皇！火鍋機率 +30% 且每次蓋鍋 +16 氣勢！',
  },
  leg_caitlin: {
    id: 'inn_leg_caitlin', name: '中場標誌火砲', kind: 'active', effect: 'deep_nova_range', color: '#d946ef', icon: '☄️',
    desc1: '超遠三分射程 +50px，傳球視野擴張', desc2: '超遠三分射程 +85px，命中 +13%', desc3: '無限射程標誌神砲！命中 +19% 並帶動全隊三分雨！',
  },
  leg_vince: {
    id: 'inn_leg_vince', name: '半人半神起飛', kind: 'active', effect: 'sky_fire_dunk', color: '#a855f7', icon: '🚀',
    desc1: '遠距起跳灌籃距離 +25px，氣勢大增', desc2: '超遠大風車抗封蓋，每扣 +12 氣勢', desc3: '史上最強扣將！起跳 +45px 且扣進必爆大量氣勢！',
  },
  leg_kira: {
    id: 'inn_leg_kira', name: '銀翼女武神空襲', kind: 'active', effect: 'alley_architect', color: '#38bdf8', icon: '🪶',
    desc1: '空接與雙人灌籃觸發率大幅提升', desc2: '空接起飛抗蓋，雙人技觸發 +35%', desc3: '天降女武神！空接與雙人灌籃幾乎無人可擋！',
  },
  leg_steph: {
    id: 'inn_leg_steph', name: '晚安廚神三分雨', kind: 'active', effect: 'deep_nova_range', color: '#facc15', icon: '👨‍🍳',
    desc1: '後撤三分命中 +9%，連進升溫更快', desc2: '2 連進即火焰燃燒，三分命中 +15%', desc3: '晚安三分秀！超遠後撤 +21% 命中並讓全場沸騰！',
  },
  leg_rodman: {
    id: 'inn_leg_rodman', name: '大蟲萬磁籃板', kind: 'passive', effect: 'glass_vacuum', color: '#ec4899', icon: '🧲',
    desc1: '籃板範圍 +12px，貼防死纏對手', desc2: '籃板範圍 +18px，外線與禁區雙重干擾', desc3: '萬磁籃板王！幾乎吸光所有反彈球並無限續命！',
  },
  star_kyrie: {
    id: 'inn_star_kyrie', name: '德魯叔蝴蝶穿花', kind: 'active', effect: 'viper_venom_cross', color: '#22d3ee', icon: '🦋',
    desc1: '花式過人頻率 +30%，終結更穩', desc2: '花式過人頻率 +48%，晃倒時間加長', desc3: '腳踝夢魘！過人頻率 +65% 並瞬間拉開無解空檔！',
  },
  star_sue: {
    id: 'inn_star_sue', name: '交響雙人指揮棒', kind: 'passive', effect: 'duo_resonance', color: '#38bdf8', icon: '🎼',
    desc1: '雙人技發動機率 +25%，助攻加速氣勢', desc2: '雙人技發動機率 +45%，搭檔命中 +12%', desc3: '完美交響樂！雙人技發動機率 +70% 並全隊提速！',
  },
  star_ja: {
    id: 'inn_star_ja', name: '無重力火箭起跳', kind: 'active', effect: 'diesel_rim_wreck', color: '#38bdf8', icon: '🛸',
    desc1: '後衛擁有中鋒級起跳灌籃抗蓋力', desc2: '隔人暴扣機率暴增並震開禁區護框手', desc3: '無視身高隔扣全場！每次暴扣瞬間引爆 +15 氣勢！',
  },
  star_joker: {
    id: 'inn_star_joker', name: '魔術巨塔全視野', kind: 'passive', effect: 'court_vision_web', color: '#facc15', icon: '🃏',
    desc1: '中鋒精準發牌，接球者命中 +8%', desc2: '雙人技與不看人妙傳頻率暴增', desc3: '球場絕對大腦！每次傳球讓隊友命中 +17% 並加氣勢！',
  },

  // ---- 5 District Bosses (15 Boss Players) ----
  r1_pg: {
    id: 'inn_r1_pg', name: '滑板風行步', kind: 'active', effect: 'first_step_burst', color: '#f97316', icon: '🛹',
    desc1: '推進速度 +10%', desc2: '推進速度 +16%，妙傳更俐落', desc3: '全場飆速 +22%，快攻連傳撕裂對手！',
  },
  r1_wg: {
    id: 'inn_r1_wg', name: '鐵網炸框鐵拳', kind: 'active', effect: 'diesel_rim_wreck', color: '#ea580c', icon: '🥊',
    desc1: '強起暴扣抗蓋提升', desc2: '灌籃震退周遭防守者', desc3: '鐵拳轟框！暴扣震飛禁區並大幅推升氣勢！',
  },
  r1_bg: {
    id: 'inn_r1_bg', name: '蠻牛油漆區卡位', kind: 'passive', effect: 'fortress_putback', color: '#fb923c', icon: '🐂',
    desc1: '籃板範圍 +8px', desc2: '進攻板高機率二次補扣', desc3: '鋼鐵油漆區！進攻板必補扣且干擾對手命中！',
  },
  r2_pg: {
    id: 'inn_r2_pg', name: '霓虹舞步殘影', kind: 'active', effect: 'viper_venom_cross', color: '#ec4899', icon: '💃',
    desc1: '過人頻率 +25%', desc2: '晃倒延長且提升外線空間', desc3: '霓虹殘影晃爆全場，過人重置特技冷卻！',
  },
  r2_wg: {
    id: 'inn_r2_wg', name: '賽博全息狙擊', kind: 'active', effect: 'deep_nova_range', color: '#a855f7', icon: '📡',
    desc1: '超遠三分射程 +40px', desc2: '外線命中 +12% 抗干擾', desc3: '全息鎖定籃框！超遠三分命中 +18%！',
  },
  r2_bg: {
    id: 'inn_r2_bg', name: '長臂雷射封鎖', kind: 'active', effect: 'swat_dominion', color: '#22d3ee', icon: '🦾',
    desc1: '封蓋距離 +6px', desc2: '追防大帽機率 +16%', desc3: '長臂遮天！封蓋機率 +26% 並快速反擊！',
  },
  r3_pg: {
    id: 'inn_r3_pg', name: '雷達暴雨空接', kind: 'active', effect: 'alley_architect', color: '#38bdf8', icon: '🌩️',
    desc1: '空接與妙傳命中加持', desc2: '雙人空接發動機率 +35%', desc3: '暴雨雷達鎖定！空接與雙人技如雷貫耳！',
  },
  r3_wg: {
    id: 'inn_r3_wg', name: '風暴雷霆暴扣', kind: 'active', effect: 'sky_fire_dunk', color: '#facc15', icon: '⛈️',
    desc1: '衝框起飛加速並加氣勢', desc2: '雷暴扣籃極難被蓋', desc3: '女戰神降世！2 連進即火焰爆發砸碎籃框！',
  },
  r3_bg: {
    id: 'inn_r3_bg', name: '海港巨掌鐵幕', kind: 'active', effect: 'swat_dominion', color: '#0ea5e9', icon: '⚓',
    desc1: '禁區威壓降對手命中', desc2: '封蓋範圍擴大 +12px', desc3: '絕對禁飛區！封蓋 +30% 並讓對手打鐵連連！',
  },
  tour_midnight_pg: {
    id: 'inn_mid_pg', name: '末班電光衝刺', kind: 'active', effect: 'first_step_burst', color: '#fbbf24', icon: '🚆',
    desc1: '突破啟動速度 +12%', desc2: '變向晃倒機率暴增', desc3: '電光列車全速突破，幾乎無法正面攔截！',
  },
  tour_midnight_wing: {
    id: 'inn_mid_wing', name: '午夜鐘響後仰', kind: 'passive', effect: 'mamba_clutch_zone', color: '#f59e0b', icon: '🕛',
    desc1: '後仰投籃無視干擾', desc2: '比賽後段全能力 +15%', desc3: '午夜主宰！讀秒後仰與三分雙倍致命！',
  },
  tour_midnight_big: {
    id: 'inn_mid_big', name: '緊急煞車釘板', kind: 'active', effect: 'swat_dominion', color: '#94a3b8', icon: '🛑',
    desc1: '追身大帽機率 +12%', desc2: '火鍋附帶大量氣勢回復', desc3: '強制煞停！扇飛所有試圖衝框的挑戰者！',
  },
  r4_pg: {
    id: 'inn_r4_pg', name: '銀河幻影戲法', kind: 'active', effect: 'viper_venom_cross', color: '#facc15', icon: '🌟',
    desc1: '幻影過人與妙傳強化', desc2: '雙人技與過人機率暴漲', desc3: '銀河魔術師！戲耍防守者並點燃全隊攻勢！',
  },
  r4_wg: {
    id: 'inn_r4_wg', name: '星光女皇王權', kind: 'passive', effect: 'mamba_clutch_zone', color: '#ef4444', icon: '👑',
    desc1: '全場攻守能力穩健加成', desc2: '關鍵時刻投射與扣籃 +16%', desc3: '三冠王權！關鍵球幾乎必中且雙人技常發！',
  },
  r4_bg: {
    id: 'inn_r4_bg', name: '天帝雷霆制裁', kind: 'active', effect: 'diesel_rim_wreck', color: '#eab308', icon: '⚡',
    desc1: '隔扣與火鍋雙棲威懾', desc2: '暴扣震飛禁區、封蓋範圍加大', desc3: '眾神之王！隔人砸框與天帝大帽雙重主宰！',
  },
};

// Tailored effect templates for generating 100% unique Innate Talents for all 75 regular tour opponents!
const EFFECT_TEMPLATES: Record<
  InnateEffectKey,
  { kind: 'active' | 'passive'; icon: string; color: string; suffixes: string[]; d1: string; d2: string; d3: string }
> = {
  first_step_burst: {
    kind: 'active', icon: '⚡', color: '#22d3ee',
    suffixes: ['疾行步', '閃衝勢', '瞬步加速', '突擊引擎', '電光起動'],
    d1: '推進速度 +9%，啟動變向更快', d2: '推進速度 +15%，突破撕開防線', d3: '推進速度 +21%，快攻突破附加 +8 氣勢！',
  },
  sky_fire_dunk: {
    kind: 'active', icon: '🔥', color: '#ff5a36',
    suffixes: ['烈焰起飛', '騰空暴擊', '空中砸框', '火鳳展翼', '重扣威能'],
    d1: '灌籃起跳更遠，每扣額外 +5 氣勢', d2: '灌籃抗封蓋提升，更快燃燒', d3: '2 連進即 ON FIRE，暴扣氣勢暴漲！',
  },
  fortress_putback: {
    kind: 'passive', icon: '🧱', color: '#f97316',
    suffixes: ['禁區卡位', '鐵牆補籃', '重裝護板', '籃下制霸', '二次重錘'],
    d1: '籃板範圍 +8px，近框防守更硬', d2: '進攻板高機率直接補扣得分', d3: '籃板範圍 +15px，補扣必進且震懾對手！',
  },
  deep_nova_range: {
    kind: 'active', icon: '🎯', color: '#a855f7',
    suffixes: ['霓虹遠砲', '深空準星', '彩虹狙擊', '極限拉射', '外線冷箭'],
    d1: '三分射程 +35px，外線命中 +6%', d2: '三分射程 +65px，外線命中 +11%', d3: '超遠神砲命中 +17% 並點燃全場！',
  },
  laser_quick_catch: {
    kind: 'passive', icon: '✨', color: '#c084fc',
    suffixes: ['零秒快射', '瞬拔準心', '定點冷砲', '接球雷射', '空檔狙殺'],
    d1: '接球投射命中 +8%', d2: '接球投射命中 +14%，抗干擾', d3: '接球投射命中 +20%，刷網回復體力！',
  },
  court_vision_web: {
    kind: 'passive', icon: '🤝', color: '#38bdf8',
    suffixes: ['魔術視野', '全場發牌', '穿針傳導', '鬼魅分球', '神準餵餅'],
    d1: '傳球使接球者下次出手 +6% 命中', d2: '接球者 +11% 命中，雙人技更易觸發', d3: '接球者 +16% 命中且助攻 +8 氣勢！',
  },
  viper_venom_cross: {
    kind: 'active', icon: '🌪️', color: '#06b6d4',
    suffixes: ['晃踝節拍', '鬼影變向', '錯拍舞步', '蛇行戲法', '殘影切入'],
    d1: '花式過人機率 +25%', d2: '過人機率 +42%，延長對手僵直', d3: '過人機率 +60%，晃倒對手重置冷卻！',
  },
  mamba_clutch_zone: {
    kind: 'passive', icon: '👑', color: '#facc15',
    suffixes: ['絕殺血脈', '讀秒之心', '關鍵美技', '冷血終結', '末節主宰'],
    d1: '關鍵時刻與後仰命中 +8%', d2: '末段全能力 +14%，極難封蓋', d3: '關鍵時刻全能力 +22%，讀秒無解！',
  },
  diesel_rim_wreck: {
    kind: 'active', icon: '💥', color: '#ef4444',
    suffixes: ['蠻力隔扣', '震地砸框', '霸王衝撞', '鋼鐵強起', '毀滅衝擊'],
    d1: '強起暴扣抗帽力上升', d2: '落地震開周遭防守者', d3: '隔人暴扣幾乎無解並震飛全禁區！',
  },
  pickpocket_ghost: {
    kind: 'active', icon: '💨', color: '#14b8a6',
    suffixes: ['鬼手斷球', '閃電纏繞', '快手掠奪', '截球獵手', '無聲抄截'],
    d1: '抄球距離加大、機率 +25%', d2: '抄球機率 +45% 並瞬間提速', d3: '死亡抄截 +65%，斷球立刻 +12 氣勢！',
  },
  swat_dominion: {
    kind: 'active', icon: '🖐️', color: '#10b981',
    suffixes: ['追魂巨掌', '釘板威懾', '蒼穹火鍋', '空中攔截', '禁飛領域'],
    d1: '火鍋封蓋範圍 +6px、機率 +10%', d2: '封蓋機率 +18% 並充能氣勢', d3: '封蓋機率 +28% 並大幅壓低對手氣勢！',
  },
  alley_architect: {
    kind: 'active', icon: '🚀', color: '#f59e0b',
    suffixes: ['高吊連線', '天際指揮', '空接導航', '飛人橋樑', '雙翼引爆'],
    d1: '空接與雙人技發動率提升', d2: '空接抗干擾且額外 +8 氣勢', d3: '雙人空接與合體技觸發率暴漲！',
  },
  euro_illusion: {
    kind: 'active', icon: '👻', color: '#38bdf8',
    suffixes: ['幻影蛇步', '幽靈滑切', '錯步拉桿', '迷蹤切入', '靈巧鑽縫'],
    d1: '切入抗干擾與過人流暢度上升', d2: '突破速度 +15%，減少被封蓋機率', d3: '幽靈切入無視一半封蓋並輕鬆上籃！',
  },
  iron_stamina_wall: {
    kind: 'passive', icon: '🛡️', color: '#059669',
    suffixes: ['鋼鐵盯防', '不屈體能', '鎖喉步法', '窒息貼防', '全場鐵盾'],
    d1: '貼防降低對手命中 -7%，減緩體力消耗', d2: '干擾 -13%，賽後疲勞減輕', d3: '窒息封鎖 -19% 命中且體力極度持久！',
  },
  glass_vacuum: {
    kind: 'passive', icon: '💪', color: '#fb7185',
    suffixes: ['制空籃板', '萬磁雙手', '鐵腕抓板', '高空清道夫', '二次生命'],
    d1: '籃板爭搶範圍 +10px', d2: '籃板範圍 +15px，補籃更準', d3: '籃板範圍 +20px 且抓板即補氣勢！',
  },
  duo_resonance: {
    kind: 'passive', icon: '🌟', color: '#f472b6',
    suffixes: ['雙星共鳴', '心電感應', '默契放大', '合體節拍', '黃金搭檔魂'],
    d1: '雙人合體技機率 +25%', d2: '雙人合體技機率 +45%，助攻 +8 氣勢', d3: '雙人合體技機率 +70% 並全隊提振！',
  },
};

const SKILL_TO_INNATE: Record<string, InnateEffectKey> = {
  meteor_dunk: 'sky_fire_dunk',
  titan_board: 'glass_vacuum',
  poster_slam: 'diesel_rim_wreck',
  windmill_flight: 'sky_fire_dunk',
  stepback_three: 'deep_nova_range',
  fadeaway_crown: 'mamba_clutch_zone',
  logo_cannon: 'deep_nova_range',
  catch_splash: 'laser_quick_catch',
  chasedown_block: 'swat_dominion',
  rip_steal: 'pickpocket_ghost',
  rim_fortress: 'fortress_putback',
  perimeter_lock: 'iron_stamina_wall',
  ankle_breaker: 'viper_venom_cross',
  nolook_dime: 'court_vision_web',
  sky_alley_oop: 'alley_architect',
  euro_phantom: 'euro_illusion',
};

export function getPlayerInnate(p: PlayerData): InnateTalent {
  if (p.innate) return p.innate;
  const cleanId = p.id.startsWith('away:') ? p.id.slice(5) : p.id;
  if (BESPOKE_INNATES[cleanId]) return BESPOKE_INNATES[cleanId];

  // Deterministic, 100% unique personalized Innate Talent for every tour opponent!
  let hash = 0;
  for (let i = 0; i < cleanId.length; i++) hash = (hash * 31 + cleanId.charCodeAt(i)) >>> 0;
  const effectKey: InnateEffectKey =
    hash % 7 === 0
      ? 'duo_resonance'
      : hash % 5 === 0 && p.role === 'PG'
        ? 'first_step_burst'
        : (SKILL_TO_INNATE[p.skill] ?? 'first_step_burst');
  const tpl = EFFECT_TEMPLATES[effectKey];
  const suffix = tpl.suffixes[hash % tpl.suffixes.length];
  return {
    id: `inn_${cleanId}`,
    name: `${p.nickname}・${suffix}`,
    kind: tpl.kind,
    effect: effectKey,
    color: tpl.color,
    icon: tpl.icon,
    desc1: tpl.d1,
    desc2: tpl.d2,
    desc3: tpl.d3,
  };
}
