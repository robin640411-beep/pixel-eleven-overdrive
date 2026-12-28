import type { EyewearId, FaceTrait, HairStyle, HeadgearId } from '../types';

export interface CosmeticOption<T extends string> {
  id: T;
  name: string;
  icon: string;
}

export const HAIR_OPTIONS: readonly CosmeticOption<HairStyle>[] = [
  { id: 'spiky', name: '熱血刺蝟頭', icon: '⚡' },
  { id: 'flame_crown', name: '烈焰沖天髮', icon: '🔥' },
  { id: 'mohawk', name: '龐克雞冠頭', icon: '🤘' },
  { id: 'afro', name: '復古爆炸頭', icon: '☁️' },
  { id: 'dreads', name: '雷鬼髒辮', icon: '🌴' },
  { id: 'cornrows', name: '地壟溝編辮', icon: '〰️' },
  { id: 'high_top', name: '90s 方塊頭', icon: '🧱' },
  { id: 'buzz_fade', name: '閃電漸層寸頭', icon: '✂️' },
  { id: 'slick', name: '復古飛機頭', icon: '💫' },
  { id: 'curtain_bangs', name: '中分俐落短髮', icon: '✨' },
  { id: 'mullet', name: '街頭狼尾頭', icon: '🐺' },
  { id: 'side_shave', name: '龐克側剃髮', icon: '🎸' },
  { id: 'samurai_bun', name: '武士沖天髻', icon: '⚔️' },
  { id: 'bald_shine', name: '傳奇閃亮光頭', icon: '💎' },
  { id: 'ponytail', name: '動感高馬尾', icon: '🎀' },
  { id: 'twin_buns', name: '雙丸子春麗頭', icon: '🍡' },
  { id: 'twin_tails', name: '熱血高雙馬尾', icon: '🌟' },
  { id: 'sleek_bob', name: '俐落波波短髮', icon: '💇' },
  { id: 'long_waves', name: '飄逸波浪長髮', icon: '🌊' },
  { id: 'braided_crown', name: '編髮女皇冠', icon: '👑' },
  { id: 'headband', name: '經典飄帶髮型', icon: '🥋' },
  { id: 'visor', name: '賽博前瀏海', icon: '🤖' },
];

export const HEADGEAR_OPTIONS: readonly CosmeticOption<HeadgearId>[] = [
  { id: 'none', name: '無頭飾', icon: '✖️' },
  { id: 'sport_headband', name: '運動頭帶', icon: '🏀' },
  { id: 'ninja_bandana', name: '武士飄帶頭巾', icon: '🥷' },
  { id: 'sweat_band_duo', name: '雙條紋潮髮帶', icon: '〰️' },
  { id: 'backwards_cap', name: '反戴棒球帽', icon: '🧢' },
  { id: 'snapback_cap', name: '街頭嘻哈帽', icon: '🧢' },
  { id: 'beanie', name: '街頭毛線冷帽', icon: '🧶' },
  { id: 'bucket_hat', name: '潮流漁夫帽', icon: '👒' },
  { id: 'sun_visor_cap', name: '運動空頂帽', icon: '🎾' },
  { id: 'durag', name: '街球絲巾頭套', icon: '🏴' },
  { id: 'cyber_headphones', name: '重低音耳機', icon: '🎧' },
  { id: 'cat_ears', name: '霓虹貓耳耳機', icon: '🐱' },
  { id: 'king_crown', name: '街球霸主金冠', icon: '👑' },
];

export const EYEWEAR_OPTIONS: readonly CosmeticOption<EyewearId>[] = [
  { id: 'none', name: '無眼鏡', icon: '✖️' },
  { id: 'rec_specs', name: '籃球護目鏡', icon: '🥽' },
  { id: 'dark_shades', name: '街頭酷炫墨鏡', icon: '🕶️' },
  { id: 'pixel_shades', name: '8-Bit 像素酷鏡', icon: '👾' },
  { id: 'cyber_visor', name: '賽博霓虹面罩', icon: '🤖' },
  { id: 'round_glasses', name: '文青圓框眼鏡', icon: '👓' },
  { id: 'half_rim', name: '指揮官半框鏡', icon: '🤓' },
  { id: 'pilot_aviators', name: '飛行員雷朋鏡', icon: '✈️' },
  { id: 'star_glasses', name: '巨星五角墨鏡', icon: '⭐' },
  { id: 'heart_shades', name: '甜酷愛心墨鏡', icon: '💖' },
];

export const FACE_DETAIL_OPTIONS: readonly CosmeticOption<FaceTrait>[] = [
  { id: 'none', name: '無臉飾', icon: '✖️' },
  { id: 'bandaid', name: '鼻樑創可貼', icon: '🩹' },
  { id: 'nose_tape', name: '運動透氣鼻貼', icon: '🏷️' },
  { id: 'cheek_stripe', name: '眼下戰紋', icon: '⚡' },
  { id: 'star_tattoo', name: '霓虹星紋貼', icon: '✨' },
  { id: 'earring', name: '黃金耳環', icon: '💍' },
  { id: 'mouthguard', name: '球星護齒', icon: '😬' },
  { id: 'scar', name: '熱血刀疤', icon: '⚔️' },
  { id: 'goatee', name: '硬派山羊鬍', icon: '🧔' },
];

export const HAIR_COLOR_SWATCHES = [
  { name: '極夜黑', hex: '#1e293b' },
  { name: '櫻木紅', hex: '#ef4444' },
  { name: '雷電金', hex: '#facc15' },
  { name: '冰藍青', hex: '#22d3ee' },
  { name: '霓虹粉', hex: '#ec4899' },
  { name: '賽博紫', hex: '#a855f7' },
  { name: '銀白霜', hex: '#f1f5f9' },
  { name: '焦糖棕', hex: '#92400e' },
  { name: '翡翠綠', hex: '#10b981' },
  { name: '烈焰橘', hex: '#f97316' },
] as const;

export const ACCENT_COLOR_SWATCHES = [
  { name: '黃金', hex: '#facc15' },
  { name: '烈紅', hex: '#ef4444' },
  { name: '冰青', hex: '#22d3ee' },
  { name: '霓虹粉', hex: '#ec4899' },
  { name: '電紫', hex: '#a855f7' },
  { name: '翡翠', hex: '#10b981' },
  { name: '天藍', hex: '#38bdf8' },
  { name: '橘焰', hex: '#f97316' },
  { name: '純白', hex: '#f8fafc' },
  { name: '酷黑', hex: '#1e293b' },
] as const;
