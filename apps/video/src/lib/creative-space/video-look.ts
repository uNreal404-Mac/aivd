import PALETTE_COLORS from "@/content/canvas-looks/palette-colors.json";

// Palette, style, lens and camera-move choices for canvas generation nodes
// (image nodes take all but camera moves). A choice is
// stored on the node; each preset carries a prompt pack in Chinese and English,
// and the pack in the prompt's language is appended when the request is built,
// so it works with every model.

export interface VideoLookPalette {
  /** Preset id, or "custom" for a palette taken from the user's image. */
  id: string;
  name: string;
  colors: string[];
}

export interface VideoLook {
  palette?: VideoLookPalette;
  style?: string;
  /** Camera moves in the order they happen, at most MAX_CAMERA_MOVES (video only). */
  cameras?: string[];
  /** Camera body, film stock or lens look. */
  lens?: string;
}

export const MAX_CAMERA_MOVES = 5;

export type PalettePreset = { id: string; zh: string; en: string; colors: string[]; image: string; prompt: string; promptZh: string };

const L = (path: string) => `/canvas-looks/${path}.webp`;
const C = (id: keyof typeof PALETTE_COLORS): string[] => PALETTE_COLORS[id];

// Colors are taken from each palette's still (8 per palette, darkest first) and kept as data in content/.
export const PALETTE_PRESETS: PalettePreset[] = [
  { id: "teal-orange", zh: "青橙电影色调", en: "Teal & orange", image: L("palette/teal-orange"), colors: C("teal-orange"),
    prompt: "teal-and-orange cinematic grade: cool teal shadows and backgrounds, warm orange skin tones and highlights, soft dusk light, gentle contrast, slightly muted saturation, fine film grain",
    promptZh: "青橙电影调色：阴影和背景偏冷青色，肤色与高光偏暖橙色，黄昏柔光，对比柔和，饱和度略低，细腻胶片颗粒" },
  { id: "golden-hour", zh: "黄金时刻色调", en: "Golden hour", image: L("palette/golden-hour"), colors: C("golden-hour"),
    prompt: "golden-hour grade: low warm sun, amber and honey highlights, long soft shadows, backlit rim light with a gentle lens flare, rich warm midtones, slightly lifted blacks",
    promptZh: "黄金时刻调色：低角度暖阳，琥珀色与蜂蜜色高光，长而柔的影子，逆光轮廓光和轻微镜头光晕，中间调温暖饱满，暗部微微抬起" },
  { id: "neon-night", zh: "霓虹夜雨色调", en: "Neon rain", image: L("palette/neon-night"), colors: C("neon-night"),
    prompt: "neon night grade: deep violet-black shadows, saturated magenta and cyan neon light, glossy reflections on wet surfaces, high contrast, light haze in the air",
    promptZh: "霓虹夜雨调色：深紫黑色暗部，高饱和洋红与青色霓虹光，潮湿地面上的光亮反射，高对比，空气中有轻微雾气" },
  { id: "misty-forest", zh: "雾林灰绿色调", en: "Misty forest", image: L("palette/misty-forest"), colors: C("misty-forest"),
    prompt: "misty forest grade: soft grey-green tones, low contrast, diffused overcast light, layered fog fading into the distance, desaturated greens, a cool and quiet mood",
    promptZh: "雾林灰绿调色：柔和的灰绿色调，低对比，阴天漫射光，层层雾气向远处淡出，绿色去饱和，清冷安静的氛围" },
  { id: "pastel-dream", zh: "粉彩甜品色调", en: "Pastel parlor", image: L("palette/pastel-dream"), colors: C("pastel-dream"),
    prompt: "pastel grade: soft pink, mint and cream tones, bright airy exposure, gentle diffused window light, low contrast, creamy highlights, a sweet and light mood",
    promptZh: "粉彩甜品调色：柔粉、薄荷绿和奶油色，明亮通透的曝光，柔和的窗光漫射，低对比，奶油般的高光，甜美轻盈" },
  { id: "noir", zh: "黑白高反差", en: "High-contrast noir", image: L("palette/noir"), colors: C("noir"),
    prompt: "high-contrast black and white: no color at all, deep crushed blacks, bright specular highlights, a single hard light source, strong shadow shapes, visible grain",
    promptZh: "黑白高反差：完全无色彩，暗部深黑，高光明亮，单一硬光源，强烈的阴影造型，明显颗粒" },
  { id: "desert", zh: "沙丘暖金色调", en: "Dune gold", image: L("palette/desert"), colors: C("desert"),
    prompt: "dune gold grade: warm ochre and sand-gold land against a pale dusty blue sky, clean hard sunlight, crisp shadows, dry warm air, a faint heat haze",
    promptZh: "沙丘暖金调色：赭石与沙金色的大地衬着浅淡的灰蓝天空，干净的硬质阳光，清晰的阴影，干燥温暖，轻微热浪扭曲" },
  { id: "arctic", zh: "冰川冷蓝色调", en: "Glacier blue", image: L("palette/arctic"), colors: C("arctic"),
    prompt: "glacier blue grade: cold cyan and steel-blue tones, bright white highlights, translucent glowing ice, cool shadows, crisp clean air, at most one small warm accent",
    promptZh: "冰川冷蓝调色：冷青色与钢蓝色调，明亮的白色高光，冰体透光发亮，阴影偏冷，空气清冽，最多保留一点小面积暖色点缀" },
  { id: "vintage-film", zh: "七十年代胶片", en: "70s film", image: L("palette/vintage-film"), colors: C("vintage-film"),
    prompt: "1970s film stock look: warm faded browns, olive and mustard tones, slightly lifted blacks, soft halation around highlights, gentle grain, warm window light",
    promptZh: "七十年代胶片质感：暖调褪色的棕色、橄榄绿与芥末黄，黑位略微抬起，高光有柔和光晕，细颗粒，温暖的窗光" },
  { id: "candy-pop", zh: "复古糖果色调", en: "Retro candy", image: L("palette/candy-pop"), colors: C("candy-pop"),
    prompt: "retro candy grade: bright cheerful pink, lemon yellow and teal, clean even daylight, saturated but soft colors, glossy surfaces, a playful 1960s mood",
    promptZh: "复古糖果调色：明快的粉色、柠檬黄和青绿色，均匀干净的日光，饱和而柔和的色彩，光亮的表面，俏皮的六十年代气息" },
  { id: "moody-wine", zh: "酒红爵士色调", en: "Wine jazz", image: L("palette/moody-wine"), colors: C("moody-wine"),
    prompt: "wine and amber grade: deep burgundy shadows, a warm amber spotlight on the subject, surroundings falling off to black, smoky air, rich low-key contrast",
    promptZh: "酒红爵士调色：深酒红色暗部，主体被暖琥珀色聚光照亮，四周暗到接近全黑，烟雾弥漫，浓郁的低调对比" },
];

export type StylePreset = { id: string; zh: string; en: string; prompt: string; promptZh: string; image: string };

export const STYLE_PRESETS: StylePreset[] = [
  { id: "cinematic", zh: "电影写实", en: "Cinematic realism",
    prompt: "cinematic live-action realism, shot on a cinema camera with anamorphic lenses, shallow depth of field, motivated natural lighting, realistic skin and fabric texture, subtle film grain, natural 24fps motion blur",
    promptZh: "电影级真人写实，电影摄影机配变形宽银幕镜头，浅景深，有光源依据的自然布光，真实的皮肤与布料质感，轻微胶片颗粒，24 帧的自然动态模糊",
    image: L("style/cinematic") },
  { id: "anime", zh: "日系动画", en: "Anime",
    prompt: "Japanese-style 2D hand-drawn animation, clean line art, cel shading with two-tone shadows, painted backgrounds, vivid skies with big clouds, expressive character animation",
    promptZh: "日系 2D 手绘动画，干净的线稿，赛璐璐上色和两层阴影，手绘背景，鲜艳的天空和大朵云彩，角色动作富有表现力",
    image: L("style/anime") },
  { id: "3d-cartoon", zh: "3D 动画电影", en: "3D animated feature",
    prompt: "stylized 3D animated feature look, soft global illumination, rounded friendly shapes, subsurface scattering on skin, clean materials, bright appealing colors, smooth character animation",
    promptZh: "风格化 3D 动画电影质感，柔和的全局光照，圆润可爱的造型，皮肤有次表面散射，材质干净，色彩明亮讨喜，角色动作流畅",
    image: L("style/3d-cartoon") },
  { id: "noir", zh: "黑白黑色电影", en: "Film noir",
    prompt: "black and white film noir, hard low-key lighting, slatted window shadows, deep blacks, wet streets, smoke and fog, heavy film grain, a tense mood",
    promptZh: "黑白黑色电影，低调硬光，百叶窗投影，深黑的暗部，湿漉漉的街道，烟雾弥漫，厚重的胶片颗粒，紧张压抑的气氛",
    image: L("style/noir") },
  { id: "cyberpunk", zh: "赛博霓虹", en: "Cyberpunk",
    prompt: "cyberpunk city aesthetic, dense neon signage, rain-soaked reflections, magenta and cyan light, holographic screens, haze and steam, futuristic street-level detail",
    promptZh: "赛博朋克城市美学，密集的霓虹招牌，雨水浸湿的地面反光，洋红与青色光线，全息屏幕，薄雾与蒸汽，充满未来感的街头细节",
    image: L("style/cyberpunk") },
  { id: "watercolor", zh: "手绘水彩", en: "Watercolor",
    prompt: "hand-painted watercolor animation, soft bleeding edges, visible paper texture, transparent layered washes, gentle pastel light, loose brushwork, calm painterly motion",
    promptZh: "手绘水彩动画，边缘柔和晕染，可见纸张纹理，透明的层层罩染，柔和淡彩的光线，笔触松弛，动态安静有画意",
    image: L("style/watercolor") },
  { id: "vintage", zh: "九十年代录像带", en: "90s VHS",
    prompt: "1990s VHS home video look, consumer camcorder feel, chromatic aberration, soft scan lines, washed-out colors, slight tracking noise, auto-exposure shifts, no on-screen text",
    promptZh: "九十年代 VHS 家庭录像质感，家用摄像机的感觉，色差错位，柔和扫描线，褪色发灰的色彩，轻微磁带噪点，自动曝光的明暗波动，画面中不出现文字",
    image: L("style/vhs") },
  { id: "documentary", zh: "纪实纪录片", en: "Documentary",
    prompt: "observational documentary style, natural available light, handheld camera, real locations, unposed moments, true-to-life color, slight focus breathing",
    promptZh: "观察式纪录片风格，现场自然光，手持拍摄，真实场景，不摆拍的瞬间，真实还原的色彩，轻微的对焦呼吸",
    image: L("style/documentary") },
  { id: "fantasy", zh: "奇幻史诗", en: "Epic fantasy",
    prompt: "epic fantasy film look, sweeping landscapes, volumetric god rays, painterly atmosphere, ancient architecture, floating dust and magic particles, a grand sense of scale",
    promptZh: "史诗奇幻电影质感，壮阔的风景，体积光与丁达尔光束，油画般的氛围，古老建筑，漂浮的尘埃与魔法粒子，宏大的尺度感",
    image: L("style/fantasy") },
  { id: "claymation", zh: "黏土定格", en: "Claymation",
    prompt: "stop-motion claymation, handmade clay characters with visible fingerprints, miniature sets, soft studio lighting, a slightly jittery stop-motion frame rate, tactile textures",
    promptZh: "黏土定格动画，手工黏土角色带有可见指纹，微缩场景，柔和的棚拍布光，略带顿挫的定格帧率，可触摸般的材质",
    image: L("style/claymation") },
];

/** One still of one subject in one set; every camera tile animates it. */
export const CAMERA_SCENE = L("camera/scene");

export type CameraMove = { id: string; zh: string; en: string; prompt: string; promptZh: string };

export const CAMERA_MOVES: CameraMove[] = [
  { id: "front-follow", zh: "迎面跟拍", en: "Leading shot",
    prompt: "Leading shot: the camera moves backward in front of the subject at their walking pace, keeping them centered in a medium shot as they walk toward the lens; smooth stabilized motion, the background flowing past behind them.",
    promptZh: "迎面跟拍：镜头在主体正前方以相同步速后退，主体朝镜头走来，始终保持在画面中心的中景；运动平稳，背景在其身后流动。" },
  { id: "side-follow", zh: "侧面跟拍", en: "Side tracking",
    prompt: "Side tracking shot: the camera travels sideways alongside the subject at the same speed, level and at a constant distance, filming them in profile; foreground objects pass between camera and subject with parallax.",
    promptZh: "侧面跟拍：镜头在主体侧面同速平行移动，高度和距离保持不变，拍摄侧面；前景物体在镜头与主体之间掠过，形成视差。" },
  { id: "truck-left", zh: "镜头左移", en: "Truck left",
    prompt: "Truck left: the camera slides smoothly from right to left on a straight track at a slow, steady speed, parallel to the scene; no rotation and no zoom, the background shifting with natural parallax.",
    promptZh: "镜头左移：镜头沿直线轨道从右向左平稳慢速横移，与场景平行；不旋转、不变焦，背景随之产生自然视差。" },
  { id: "truck-right", zh: "镜头右移", en: "Truck right",
    prompt: "Truck right: the camera slides smoothly from left to right on a straight track at a slow, steady speed, parallel to the scene; no rotation and no zoom, the background shifting with natural parallax.",
    promptZh: "镜头右移：镜头沿直线轨道从左向右平稳慢速横移，与场景平行；不旋转、不变焦，背景随之产生自然视差。" },
  { id: "crane-up", zh: "镜头上移", en: "Pedestal up",
    prompt: "Pedestal up: the camera rises vertically in one smooth, slow move from eye level to a high angle, keeping the subject in frame and gradually revealing the surroundings below.",
    promptZh: "镜头上移：镜头从平视高度一镜缓慢平稳地垂直升起到高角度，主体始终在画面内，逐渐展现下方的环境。" },
  { id: "crane-down", zh: "镜头下移", en: "Pedestal down",
    prompt: "Pedestal down: the camera descends vertically in one smooth, slow move from a high angle to near the ground, ending at the subject's eye level.",
    promptZh: "镜头下移：镜头从高处一镜缓慢平稳地垂直下降到贴近地面，最后停在与主体平视的高度。" },
  { id: "rush-in", zh: "急速推进", en: "Rapid push-in",
    prompt: "Rapid push-in: the camera accelerates forward toward the subject, going from a wide shot to a tight close-up within a second or two, with a strong sense of speed and slight motion blur, then settles.",
    promptZh: "急速推进：镜头加速冲向主体，一两秒内从全景推到近景特写，速度感强烈，带轻微动态模糊，随后稳住。" },
  { id: "rush-out", zh: "急速后移", en: "Rapid pull-back",
    prompt: "Rapid pull-back: the camera starts close on the subject and pulls back fast, quickly widening to reveal the whole space around them, with a burst of speed and slight motion blur, then settles.",
    promptZh: "急速后移：镜头从主体近景开始快速后撤，迅速拉开展现周围的完整空间，带爆发般的速度感和轻微动态模糊，随后稳住。" },
  { id: "fpv", zh: "FPV 穿越机", en: "FPV drone",
    prompt: "FPV drone shot: a small agile drone flies fast and low through the scene, banking and weaving through gaps and skimming close past surfaces, in fluid continuous motion with an immersive feel.",
    promptZh: "FPV 穿越机：小型穿越机在场景中低空高速飞行，倾斜转弯、穿过缝隙，贴着物体表面掠过，动作连贯流畅，沉浸感很强。" },
  { id: "one-take", zh: "一镜到底", en: "One continuous take",
    prompt: "One continuous take with no cuts: the camera glides through the space from one area to the next, following the action and changing height and direction fluidly, all in a single unbroken shot.",
    promptZh: "一镜到底：全程不切镜头，镜头在空间中从一处平滑滑行到另一处，跟随动作推进，高度和方向流畅变化，始终是一个连续镜头。" },
  { id: "orbit", zh: "环绕主体", en: "Orbit",
    prompt: "Orbit shot: the camera circles smoothly around the subject at a constant distance and height, keeping them centered while the background turns behind them, in a slow, steady arc.",
    promptZh: "环绕主体：镜头以固定的距离和高度围绕主体平稳环绕，主体始终居中，背景在其身后转动，弧线缓慢稳定。" },
  { id: "push-in", zh: "缓慢推近", en: "Slow push-in",
    prompt: "Slow push-in: the camera dollies forward very slowly and steadily toward the subject, from a medium shot to a close-up, building quiet intensity; a physical move, not a zoom.",
    promptZh: "缓慢推近：镜头非常缓慢、稳定地向主体推进，从中景推到近景，逐渐积蓄情绪张力；是机位移动，不是变焦。" },
  { id: "pull-out", zh: "拉远揭示", en: "Pull-out reveal",
    prompt: "Pull-out reveal: the camera starts on a close-up of the subject and slowly dollies backward, widening steadily to reveal the larger scene around them.",
    promptZh: "拉远揭示：镜头从主体近景开始缓慢向后拉，画面平稳展开，逐步揭示周围更大的场景。" },
  { id: "handheld", zh: "手持纪实", en: "Handheld",
    prompt: "Handheld camera: an operator holds the camera at shoulder height, with natural slight sway and micro-shake and small reactive reframing as the subject moves, giving documentary immediacy.",
    promptZh: "手持纪实：摄影师肩扛手持拍摄，有自然的轻微晃动和细小抖动，随主体移动做小幅度的即时构图调整，带有纪录片般的现场感。" },
  { id: "dolly-zoom", zh: "希区柯克变焦", en: "Dolly zoom",
    prompt: "Dolly zoom: the camera dollies toward the subject while zooming out at the same rate, so the subject stays the same size in frame while the background stretches and warps behind them, a dizzy, unsettling effect.",
    promptZh: "希区柯克变焦：镜头一边向主体推进一边同步向外变焦，主体在画面中大小不变，背景却在其身后被拉伸变形，产生眩晕不安的效果。" },
  { id: "rise-orbit", zh: "盘旋抬升", en: "Rising orbit",
    prompt: "Rising orbit: the camera circles around the subject while steadily climbing, starting at eye level and ending high above them, the surroundings opening up below in one smooth spiral.",
    promptZh: "盘旋抬升：镜头一边环绕主体一边持续升高，从平视开始，最后到主体上方的高处，周围环境在下方逐渐展开，形成一个平滑的螺旋上升。" },
  { id: "low-orbit", zh: "低角度环绕", en: "Low-angle orbit",
    prompt: "Low-angle orbit: the camera stays close to the ground, looking up at the subject, and circles them slowly so they tower against the sky; steady, heroic framing.",
    promptZh: "低角度环绕：镜头贴近地面仰拍主体，缓慢绕其环绕，主体在天空衬托下显得高大；运动稳定，构图有英雄感。" },
  { id: "pov", zh: "第一视角", en: "First-person view",
    prompt: "First-person point of view: the camera is the character's eyes, moving at head height with natural walking bob and turning to look around; the character's own hands may enter the frame.",
    promptZh: "第一视角：镜头就是角色的眼睛，在头部高度随步伐自然起伏地移动，并转头环顾四周；角色自己的手可以进入画面。" },
  { id: "whip-pan", zh: "快速摇摄", en: "Whip pan",
    prompt: "Whip pan: the camera holds, then swings sideways very fast on the spot, the image smearing into a streak of motion blur, and snaps to a stop on the new subject.",
    promptZh: "快速摇摄：镜头先停住，然后原地极快地横向甩动，画面拖出一道运动模糊，再干脆地停在新的主体上。" },
  { id: "rack-focus", zh: "焦点转移", en: "Rack focus",
    prompt: "Rack focus: the camera stays still while focus shifts smoothly from the foreground to the subject behind it, the first plane melting into blur as the second sharpens.",
    promptZh: "焦点转移：机位不动，焦点从前景平滑地转移到后面的主体上，前一层逐渐虚化，后一层随之变清晰。" },
];

export type LensPreset = { id: string; zh: string; en: string; prompt: string; promptZh: string; image: string };

/** Camera bodies, film stocks and lenses; every tile shows the same subject. */
export const LENS_PRESETS: LensPreset[] = [
  { id: "digital", zh: "现代数字", en: "Modern digital", image: L("lens/digital"),
    prompt: "shot on a modern digital cinema camera: clean, sharp, neutral color, wide dynamic range, no grain",
    promptZh: "现代数字电影机拍摄：画面干净锐利，色彩中性，宽容度高，没有颗粒" },
  { id: "film-35", zh: "35mm 胶片", en: "35mm film", image: L("lens/film-35"),
    prompt: "shot on 35mm color motion picture film: organic grain, gentle halation around highlights, rich but soft color",
    promptZh: "35mm 彩色电影胶片拍摄：自然的胶片颗粒，高光周围有柔和光晕，色彩浓郁而柔和" },
  { id: "vhs", zh: "VHS 录像带", en: "VHS camcorder", image: L("lens/vhs"),
    prompt: "recorded on a 1990s VHS camcorder: soft smeared color, scan lines, chromatic fringing, slight tracking noise, no on-screen text",
    promptZh: "九十年代 VHS 摄像机录制：色彩柔软发糊，有扫描线、色边和轻微磁带噪点，画面中不出现文字" },
  { id: "bw-film", zh: "黑白胶片", en: "B&W film", image: L("lens/bw-film"),
    prompt: "shot on black and white film: silver gelatin tones, strong grain, deep rich blacks, no color",
    promptZh: "黑白胶片拍摄：银盐质感，颗粒明显，黑位深沉，完全无彩色" },
  { id: "compact-flash", zh: "千禧卡片机", en: "Y2K compact", image: L("lens/compact-flash"),
    prompt: "early-2000s compact digital camera with direct on-camera flash: harsh flash light, slight overexposure, cool cast, a little sensor noise",
    promptZh: "千禧年代卡片数码相机加机顶直闪：闪光生硬，略微过曝，偏冷色，带一点噪点" },
  { id: "soft-mist", zh: "柔光滤镜", en: "Soft mist filter", image: L("lens/soft-mist"),
    prompt: "soft mist diffusion filter: glowing highlights, lowered contrast, a dreamy bloom",
    promptZh: "柔光雾镜：高光发光晕开，对比度降低，画面朦胧梦幻" },
  { id: "fisheye", zh: "鱼眼广角", en: "Fisheye", image: L("lens/fisheye"),
    prompt: "fisheye ultra-wide lens close to the subject: strong barrel distortion, curved horizon, very wide field of view",
    promptZh: "鱼眼超广角镜头贴近主体拍摄：强烈的桶形畸变，地平线弯曲，视野极宽" },
  { id: "wide-24", zh: "24mm 广角", en: "24mm wide", image: L("lens/wide-24"),
    prompt: "24mm wide-angle lens: wide view of the environment, the subject smaller in frame, slight perspective stretch at the edges",
    promptZh: "24mm 广角镜头：环境视野开阔，主体在画面中较小，画面边缘有轻微透视拉伸" },
  { id: "portrait-85", zh: "85mm 人像", en: "85mm portrait", image: L("lens/portrait-85"),
    prompt: "85mm portrait lens: flattering head-and-shoulders framing, creamy background blur",
    promptZh: "85mm 人像镜头：头肩构图，五官比例自然好看，背景奶油般虚化" },
  { id: "tele-135", zh: "135mm 长焦", en: "135mm telephoto", image: L("lens/tele-135"),
    prompt: "135mm telephoto lens: compressed perspective that pulls the background close behind the subject, tight framing",
    promptZh: "135mm 长焦镜头：透视压缩，背景被拉近贴在主体身后，构图紧凑" },
  { id: "f14", zh: "f/1.4 浅景深", en: "f/1.4 shallow focus", image: L("lens/f14"),
    prompt: "shot wide open at f/1.4: razor-thin focus on the subject's eyes, everything else melting into soft bokeh",
    promptZh: "f/1.4 大光圈拍摄：焦点极薄，只落在主体眼睛上，其余部分都化成柔和的焦外光斑" },
  { id: "f11", zh: "f/11 全景深", en: "f/11 deep focus", image: L("lens/f11"),
    prompt: "stopped down to f/11 for deep focus: everything from the foreground to the far background sharp",
    promptZh: "f/11 小光圈深景深：从前景到远处背景全部清晰" },
];

export const findStyle = (id?: string) => (id ? STYLE_PRESETS.find((row) => row.id === id) : undefined);
export const findCamera = (id?: string) => (id ? CAMERA_MOVES.find((row) => row.id === id) : undefined);
export const findLens = (id?: string) => (id ? LENS_PRESETS.find((row) => row.id === id) : undefined);

const HEX = /^#[0-9a-f]{6}$/i;

/** Keeps only fields that a stored canvas may safely carry. */
export function sanitizeLook(raw: unknown): VideoLook | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const value = raw as Record<string, unknown>;
  const look: VideoLook = {};
  const palette = value.palette as Record<string, unknown> | undefined;
  if (palette && typeof palette === "object" && Array.isArray(palette.colors)) {
    const colors = palette.colors.filter((color): color is string => typeof color === "string" && HEX.test(color)).slice(0, 8);
    if (colors.length) {
      look.palette = {
        id: typeof palette.id === "string" ? palette.id.slice(0, 40) : "custom",
        name: typeof palette.name === "string" ? palette.name.slice(0, 40) : "",
        colors,
      };
    }
  }
  if (typeof value.style === "string" && findStyle(value.style)) look.style = value.style;
  // Older canvases stored a single move under "camera".
  const moves = Array.isArray(value.cameras) ? value.cameras : typeof value.camera === "string" ? [value.camera] : [];
  const cameras = moves.filter((id): id is string => typeof id === "string" && Boolean(findCamera(id))).slice(0, MAX_CAMERA_MOVES);
  if (cameras.length) look.cameras = cameras;
  if (typeof value.lens === "string" && findLens(value.lens)) look.lens = value.lens;
  return look.palette || look.style || look.cameras || look.lens ? look : undefined;
}

export type LookLang = "zh" | "en";

export const findPalettePreset = (id?: string) => (id ? PALETTE_PRESETS.find((row) => row.id === id) : undefined);

/** Chinese when the prompt is written in Chinese, otherwise English. */
export const promptLang = (prompt: string): LookLang => (/[\u3400-\u9fff]/.test(prompt) ? "zh" : "en");

/** The prompt pack one palette adds: the preset's grade, or the custom palette's colors. */
export function paletteDirection(palette: VideoLookPalette | undefined, lang: LookLang): string {
  if (!palette?.colors.length) return "";
  const preset = findPalettePreset(palette.id);
  const colors = palette.colors.slice(0, 6).join(", ");
  if (preset) return lang === "zh" ? `${preset.promptZh}，主色参考 ${colors}。` : `Color grade: ${preset.prompt}; key colors ${colors}.`;
  return lang === "zh" ? `调色：以 ${colors} 为主色调统一画面色彩。` : `Color grade: build the whole grade around ${colors}.`;
}

export function styleDirection(id: string | undefined, lang: LookLang): string {
  const style = findStyle(id);
  if (!style) return "";
  return lang === "zh" ? `画面风格：${style.promptZh}。` : `Visual style: ${style.prompt}.`;
}

export function lensDirection(id: string | undefined, lang: LookLang): string {
  const lens = findLens(id);
  if (!lens) return "";
  return lang === "zh" ? `镜头：${lens.promptZh}。` : `Camera and lens: ${lens.prompt}.`;
}

const ORDER_ZH = ["先", "然后", "接着", "再", "最后"];

/** One move, or the moves in order ("first…, then…, finally…"). */
export function cameraDirection(ids: string[] | undefined, lang: LookLang): string {
  const moves = (ids ?? []).map(findCamera).filter((move): move is CameraMove => Boolean(move)).slice(0, MAX_CAMERA_MOVES);
  if (!moves.length) return "";
  if (moves.length === 1) return lang === "zh" ? `运镜：${moves[0].promptZh}` : `Camera movement: ${moves[0].prompt}`;
  if (lang === "zh") {
    const steps = moves.map((move, index) => `${index === moves.length - 1 ? "最后" : ORDER_ZH[index]}${move.promptZh}`);
    return `运镜（${moves.length} 段，按顺序衔接成一个连续镜头）：${steps.join("")}`;
  }
  const steps = moves.map((move, index) => `${index === 0 ? "First" : index === moves.length - 1 ? "Finally" : "Then"}, ${move.prompt}`);
  return `Camera movement in ${moves.length} parts, flowing into one continuous shot. ${steps.join(" ")}`;
}

/** The prompt pack a look adds to the prompt, or "" for none. Images get no camera moves. */
export function lookDirections(look?: VideoLook, lang: LookLang = "en", kind: "video" | "image" = "video"): string {
  if (!look) return "";
  const parts = [styleDirection(look.style, lang), lensDirection(look.lens, lang), paletteDirection(look.palette, lang),
    kind === "video" ? cameraDirection(look.cameras, lang) : ""];
  return parts.filter(Boolean).join(lang === "zh" ? "" : " ");
}

/** The user's prompt followed by the look's prompt pack, in the prompt's language. */
export function promptWithLook(prompt: string, look?: VideoLook, kind: "video" | "image" = "video"): string {
  const text = prompt.trim();
  const lang = promptLang(text);
  const extra = lookDirections(look, lang, kind);
  if (!extra) return text;
  if (!text) return extra;
  if (lang === "zh") return /[。！？.!?]$/.test(text) ? `${text}${extra}` : `${text}。${extra}`;
  const joiner = /[.!?。！？]$/.test(text) ? " " : ". ";
  return `${text}${joiner}${extra}`;
}

export const rgbToHex = ([r, g, b]: [number, number, number]) =>
  `#${[r, g, b].map((channel) => Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, "0")).join("")}`;
