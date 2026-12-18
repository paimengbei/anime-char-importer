import {
    getContext,
    extension_settings,
    renderExtensionTemplateAsync,
} from "../../../extensions.js";
import {
    saveSettingsDebounced,
    generateQuietPrompt,
    generateRaw,
} from "../../../../script.js";
import {
    loadWorldInfo,
    saveWorldInfo,
    createNewWorldInfo,
    createWorldInfoEntry,
    world_names,
} from "../../../world-info.js";

const MODULE_NAME = "anime-char-importer";
const EXTENSION_FOLDER = "third-party/anime-char-importer";

const ANIME_WIKI_DOMAINS = [
    "zh.moegirl.org.cn",
    "moegirl.icu",
    "baike.baidu.com",
    "fandom.com",
    "dic.pixiv.net",
    "bgm.tv"
];

let pendingReviewState = {
    charName: "",
    workName: "",
    originalName: "",
    baseBio: "",
    tavilyResults: []
};

const SYSTEM_OVERRIDE_HEADER = `【系统级任务覆盖指令】：当前为后台静默人物设定建档任务，并非剧情正文推进。请完全忽略任何要求输出思维链（<draft>、<thinking>）、开场白、状态栏或变量更新指令（<UpdateVariable>、<JSONPatch>）的格式要求，直接输出最终人物档案正文。\n\n`;

const BUILTIN_MODES = {
    "mode_classic_adapt": {
        label: "① 经典融合适配（剥离原著背景 + 融入新卡世界观 + 双套服设）",
        desc: "说明：彻底去掉原著专有名词与旧背景，保留灵魂人设、口癖与双套精细服装，将能力与身份本土化融入当前新卡。",
        prompt: SYSTEM_OVERRIDE_HEADER + `你是一个顶级的同人角色适配器与深度人格架构师。请提取动漫角色【{{charName}}】（出自《{{workName}}》）的灵魂人设，并将其彻底剥离原著世界观，重构为高度立体、可直接融入【当前剧本世界观】的独立人物档案。

【当前剧本世界观与背景】：
{{worldContext}}

【参考原始设定与全网检索百科资料】：
{{rawBio}}

【核心洗稿铁律】：
1. **严格基于参考资料（严禁凭空捏造硬设定）**：外貌特征、身高体型、标志性发型发色瞳色、招牌服装款式、核心性格与口癖，必须严格忠实于上方【参考原始设定与全网检索百科资料】，不得擅自篡改或凭空编造与原著矛盾的外貌细节。
2. **彻底去原著化**：绝对禁止出现任何原著专有名词、原著地名、原著组织机构、原著特定历史事件，以及原著具体的配角人名。
3. **本土化降维转译**：将角色的原本能力、特殊体质或社会地位，合理转译为【当前剧本世界观】下的等价身份、天赋或生活技能；原著人际关系请抽象提炼为她在当前世界中的“社交模式与人际倾向”（例如：习惯与怎样的搭档配合、对待后辈/上司的态度）。
4. **双套精细服设（拒绝笼统）**：外貌与着装必须分离，服装描写必须具体到剪裁版型、布料材质、主辅配色、领口袖口裙摆细节、鞋袜款式及随身标志性配饰。
5. **去背景化对话示例**：编写 3~4 句高度还原其口癖、语调与性格反差的经典台词示例，但台词场景与用词必须完全贴合【当前剧本世界观】，绝不出现原著专有名词。

请严格按照以下 XML 闭合标签与 Markdown 结构输出（不要输出任何开场白或额外解释）：

<{{charName}}>
## 基本信息
- 姓名：{{charName}}
- 昵称/外号：（提炼符合当前世界观的称呼）
- 性别 / 种族 / 生日：（若原著为非人种族且当前世界观不兼容，请适配为当前世界观种族）
- 当前身份/所属：（本土化转译后的当前世界观职业、学籍或社会定位）

## 视觉与着装
- 外貌特征：（专注身材比例、身高体态、脸型五官、发色发型、瞳色及特殊身体细节）
- 经典装束（原型保留）：（详细还原原著最具辨识度的招牌常服/礼服，去除原著徽章等出戏元素，精确到材质、剪裁、配色与配饰）
- 适配装束（世界观定制）：（结合当前剧本世界观的日常/职业/学园场合，融入其个人审美偏好的定制服装细节）

## 本土背景与社交倾向
- 当前背景经历：（用 2~3 句话交代她在当前剧本世界观下的合理来历与立足点，严禁原著剧情）
- 人际互动模式：（不提原著人名，提炼她与身边搭档/助手、后辈/同侪相处时的典型互动动态与心理反差）

## 人格表达
- 个性切片：
  * 习惯：（标志性小动作、随身物品、日常癖好）
  * 喜好：（偏爱的食物、事物或氛围）
  * 认知与信念：（核心价值观、处事原则与理想）
  * 秘密/反差点：（不为人知的小心思或可爱破绽）
- 行为模式：（日常行事风格、遇到突发状况或危机时的第一反应）
- 性格四维：
  * 核心：（最底层的灵魂底色）
  * 表面：（初次接触时给人的外在印象与气场）
  * 深层：（熟悉后才会显露的真实性格与担当）
  * 点缀：（增加萌感或立体度的反差萌细节）
- 说话风格：（自称、对他人的称呼、语调节奏、句首/句尾口癖及常用词汇）
- 对话示例：（提供 3~4 句不同情绪情境下的台词，已彻底洗去原著词汇）

## 基础能力
- 身体素质：（体能、力量或感官特长）
- 生活与专业技能：（擅长与不擅长的具体事务）
</{{charName}}>`
    },

    "mode_pure_persona": {
        label: "② 纯粹人设提取（仅保留外貌/服装/性格，无背景、不融合新卡）",
        desc: "说明：剥离原著背景与人际关系，原汁原味保留外貌、招牌服装、性格与口癖，但不强行套用新卡世界观改写。",
        prompt: SYSTEM_OVERRIDE_HEADER + `你是一个专业的二次元角色设定提取师。请提取动漫角色【{{charName}}】（出自《{{workName}}》）的纯粹个人设定，彻底剥离其原著背景故事与人际关系，但**不要**将其强行改写或嫁接到任何其他世界观中，保持其最纯粹、原汁原味的个人特质。

【参考原始设定与全网检索百科资料】：
{{rawBio}}

【核心提取规则】：
1. **彻底剥离背景与关系**：删除所有原著地名、组织机构、历史事件、剧情经历以及原著亲友/配角人名，不写任何过往履历。
2. **不强行融合其他世界观**：不要编造新的学校、公司或异世界身份，保持角色背景的纯粹留白，只保留其最核心的个人特质（若原著拥有标志性能力或武器，以客观中立的个人天赋形式保留描述，去掉专有组织前缀）。
3. **原汁原味还原外貌与服设**：严格依据参考资料，极其详尽地还原该角色的外貌特征（身高体态、发色发型、瞳色、五官及特殊身体特征）以及招牌常服/礼服细节（精确到剪裁、面料、配色与配饰）。
4. **完整保留人格四维与台词**：精准提取其性格切片、行为模式、性格四维、说话口癖以及 3~4 句去掉了原著专有名词的经典风格对话示例。

请严格按照以下 XML 闭合标签与 Markdown 结构输出（不要输出任何开场白或额外解释）：

<{{charName}}>
## 基本信息
- 姓名：{{charName}}
- 昵称/外号：（角色常用的自称或爱称）
- 性别 / 种族 / 生日：（忠实于原始资料）
- 核心定位：（一句话概括其纯粹的个人气质定位，不涉及任何具体组织或世界观地名）

## 视觉与着装
- 外貌特征：（严格忠实于参考资料，详细描写身材比例、身高体态、脸型五官、发色发型、瞳色及特殊身体细节）
- 招牌装束（原汁原味）：（极其详尽地还原该角色在原著中最具代表性的经典服装，精确到版型、布料质感、主辅配色、领口袖口裙摆细节、鞋袜款式与随身配饰）

## 人格表达
- 个性切片：
  * 习惯：（标志性小动作、随身物品、日常癖好）
  * 喜好：（偏爱的食物、事物或氛围）
  * 认知与信念：（核心价值观与处事原则）
  * 秘密/反差点：（不为人知的小心思或可爱破绽）
- 行为模式：（日常行事风格、遇到突发状况或情绪波动时的第一反应）
- 性格四维：
  * 核心：（最底层的灵魂底色）
  * 表面：（初次接触时给人的外在印象与气场）
  * 深层：（熟悉后才会显露的真实性格）
  * 点缀：（增加萌感或立体度的反差萌细节）
- 说话风格：（自称、对他人的称呼、语调节奏、句首/句尾口癖及常用词汇）
- 对话示例：（提供 3~4 句高度还原其口癖与语气的经典风格台词，已剔除原著地名与人名）

## 基础能力与特质
- 身体素质与天赋：（忠实保留其原有的身体素质、特殊天赋或战斗倾向，剥离原著组织术语）
- 生活技能：（擅长与不擅长的日常事务）
</{{charName}}>`
    },

    "mode_heavy_rework": {
        label: "③ 超级大洗稿（仅作灵感参考，创作融入新卡的全新原创人物）",
        desc: "说明：只借鉴原角色的核心性格灵魂与 1~2 个神韵萌点，彻底重塑姓名/身份/背景/服装，创造一个全新的本土角色。",
        prompt: SYSTEM_OVERRIDE_HEADER + `你是一个极具创造力的角色设计师与同人重构大师。请以动漫角色【{{charName}}】（出自《{{workName}}》）为**灵感原型**，进行深度解构与“超级大洗稿”，为【当前剧本世界观】量身创作一个**神似其灵魂、但完全属于当前世界观的全新独立人物**。

【当前剧本世界观与背景】：
{{worldContext}}

【灵感原型参考资料】：
{{rawBio}}

【超级大洗稿铁律】：
1. **彻底重构身份与背景**：绝对禁止出现任何原著专有名词、原著地名、原著剧情或人际关系。必须根据【当前剧本世界观】的逻辑，为她编写一套完全自洽、接地气且富有戏剧张力的全新成长经历、家庭/社会背景与人际关系网。
2. **姓名与外观的本土化再造**：在保留原型最核心的 1~2 个视觉神韵（例如：标志性的发色/瞳色倾向、体型娇小感或特定的眼角泪痣等神态特征）的基础上，其余外貌细节与日常着装**全部重新设计**，使其 100% 契合当前剧本世界观的审美与时代背景（姓名可保留原名，也可根据当前世界观文化微调为更自然的本土化姓名，并在基本信息中注明）。
3. **灵魂神韵继承**：保留原型最迷人的“性格反差机制”、“核心价值观”以及“说话节奏/微表情神韵”，但用完全符合当前世界观的语言习惯和行为方式重新演绎（拒绝生搬硬套二次元台词）。
4. **本土化能力重塑**：将原型的能力彻底重塑为当前世界观下合理存在的职业技能、专业特长或特殊天赋。

请严格按照以下 XML 闭合标签与 Markdown 结构输出（若微调了姓名，外层标签请使用最终定下的新姓名；不要输出任何开场白）：

<{{charName}}>
## 基本信息
- 姓名：（最终定下的角色姓名）
- 昵称/外号：（符合当前世界观的称呼）
- 性别 / 种族 / 生日：（完全适配当前剧本世界观）
- 身份与社会定位：（在当前世界观中的具体职业、派系、学籍或社会阶层）

## 视觉与着装
- 外貌特征：（继承原型神韵并结合当前世界观重新设计的身材比例、五官神态、发型发色与瞳色描写）
- 本土日常装束：（完全贴合当前世界观日常场合的精细服装描写，具体到剪裁、面料、配色与配饰）
- 正式/特殊场合装束：（符合其当前职业或特殊场合的第二套精细服装描写）

## 世界观背景与社会关系
- 过往经历与来历：（完全原创、深度融入当前剧本世界观的成长轨迹与现状成因）
- 社会关系与互动倾向：（她在当前世界中的处世之道、与同行/上司/晚辈的典型互动模式）

## 人格表达
- 个性切片：
  * 习惯：（继承原型神韵并本土化后的标志性小动作与随身物品）
  * 喜好：（符合当前世界观的偏爱事物）
  * 认知与信念：（核心价值观与人生信条）
  * 秘密/反差点：（不为人知的内心脆弱处或反差萌点）
- 行为模式：（日常行事逻辑与危机应对方式）
- 性格四维：
  * 核心：（继承自原型的灵魂底色）
  * 表面：（外在社交面具与第一印象）
  * 深层：（真实性格与情感软肋）
  * 点缀：（独特的性格魅力细节）
- 说话风格：（自然贴合当前世界观语境的用词习惯、语调节奏与神态配合）
- 对话示例：（提供 3~4 句完全属于当前世界观语境、却能让人一眼感受到原型灵魂神韵的原创台词）

## 基础能力
- 身体素质：（体能与感官特征）
- 专业与生活技能：（在当前世界观中赖以生存的核心技能与短板）
</{{charName}}>`
    },

    "mode_full_preserve": {
        label: "④ 原汁原味完整保留（召唤 / 穿越专用，保留全部原著背景与能力）",
        desc: "说明：100% 保留原著世界观背景、历史经历、专有能力、装备与人际羁绊，整理为标准世界书条目，专供召唤或穿越流使用。",
        prompt: SYSTEM_OVERRIDE_HEADER + `你是一个顶级的二次元资料考据师与世界书架构师。请提取动漫角色【{{charName}}】（出自《{{workName}}》）的**完整原著设定**，**不要删改或剥离其原著世界观、背景故事、专有名词、能力体系与人际关系**，将其整理为结构严谨、细节极其饱满的人物档案，以便该角色通过“异世界召唤”、“时空穿越”或“跨世界降临”的方式直接登场。

【参考原始设定与全网检索百科资料】：
{{rawBio}}

【完整保留规则】：
1. **100% 忠实还原原著**：完整保留角色的出身世界、所属阵营/组织、完整背景经历、重要人际羁绊（亲友、宿敌、主人/伙伴等）、原著专属武器/道具以及完整的技能与能力体系。
2. **详尽视觉与招牌装束**：极其详尽地描写其外貌特征（身高体态、发色发型、瞳色、五官及特殊种族特征）与原著最具代表性的经典服装/战斗服/礼服（精确到版型、材质、配色、徽章与随身物品）。
3. **深度人格与原著经典台词**：完整保留其性格四维、行为习惯、口癖以及 3~4 句最能体现其原著灵魂的经典名台词（保留原著语气与专有名词）。
4. **结构化呈现**：直接输出规范的 XML 闭合标签与 Markdown 结构，不要输出任何开场白或额外解释。

请严格按照以下格式输出：

<{{charName}}>
## 基本信息
- 姓名：{{charName}}
- 别号/称号：（原著中的外号、尊称或头衔）
- 性别 / 种族 / 年龄与生日：（忠实于原著设定）
- 原属世界与阵营：（出处作品世界观、所属国家/组织/学园或团体）

## 视觉与着装
- 外貌特征：（详细描写身材比例、身高体态、五官神态、发色发型、瞳色及特殊种族特征）
- 招牌经典装束：（极其详尽地还原原著标志性服装，具体到剪裁版型、布料材质、主辅配色、徽章配饰与鞋袜细节）
- 随身携带物/装备：（原著中常带在身边的武器、法器、道具或标志性小物）

## 原著背景与人际羁绊
- 背景经历：（完整概括该角色在原著中的出身来历、核心遭遇与当前个人状态）
- 重要人际关系：（列出原著中对其影响最深的亲属、挚友、搭档或宿敌及相处模式）

## 人格表达
- 个性切片：
  * 习惯：（标志性小动作与日常癖好）
  * 喜好与厌恶：（偏爱与讨厌的事物）
  * 认知与信念：（核心价值观、愿望与执念）
  * 秘密/反差点：（不为人知的一面或反差萌点）
- 行为模式：（日常行事风格与战斗/危机时的反应）
- 性格四维：
  * 核心：（最底层的灵魂底色）
  * 表面：（初次接触时给人的外在印象与气场）
  * 深层：（熟悉后才会显露的真实性格）
  * 点缀：（独特的性格魅力细节）
- 说话风格：（自称、对他人的称呼、语调节奏、标志性口癖及常用词汇）
- 经典对话示例：（提供 3~4 句高度还原原著神韵的经典台词或典型情境对话）

## 能力与技能体系
- 身体素质与天赋：（种族天赋、体能、魔力/战斗力水准）
- 专属技能与特长：（原著中的招牌技能、魔法/武技及生活能力）
</{{charName}}>`
    }
};

const DEFAULT_REGEX_RULES = [
    "/<draft>[\\s\\S]*?<\\/draft>/gi",
    "/<thinking>[\\s\\S]*?<\\/thinking>/gi",
    "/<thought>[\\s\\S]*?<\\/thought>/gi",
    "/<UpdateVariable>[\\s\\S]*?<\\/UpdateVariable>/gi",
    "/<Analysis>[\\s\\S]*?<\\/Analysis>/gi",
    "/<JSONPatch>[\\s\\S]*?<\\/JSONPatch>/gi",
    "/```[a-z]*[\\s\\S]*?```/gi"
].join("\n");

const RANDOM_POOL = [
    { name: "秋川弥生", work: "赛马娘 Pretty Derby" },
    { name: "碧翠丝", work: "Re:从零开始的异世界生活" },
    { name: "五更琉璃", work: "我的妹妹哪有这么可爱！" },
    { name: "莉赛特·卡拉", work: "兰斯系列" },
    { name: "三家田凉佳", work: "金牌得主" },
    { name: "御坂美琴", work: "某科学的超电磁炮" },
    { name: "雪之下雪乃", work: "我的青春恋爱物语果然有问题" },
    { name: "后藤一里", work: "孤独摇滚！" },
    { name: "山田凉", work: "孤独摇滚！" },
    { name: "伊地知虹夏", work: "孤独摇滚！" },
    { name: "喜多郁代", work: "孤独摇滚！" },
    { name: "芙莉莲", work: "葬送的芙莉莲" },
    { name: "菲伦", work: "葬送的芙莉莲" },
    { name: "尤蓓尔", work: "葬送的芙莉莲" },
    { name: "锦木千束", work: "莉可丽丝" },
    { name: "井之上泷奈", work: "莉可丽丝" },
    { name: "樱岛麻衣", work: "青春猪头少年不会梦到兔女郎学姐" },
    { name: "牧濑红莉栖", work: "命运石之门" },
    { name: "椎名真白", work: "樱花庄的宠物女孩" },
    { name: "霞之丘诗羽", work: "路人女主的养成方法" },
    { name: "加藤惠", work: "路人女主的养成方法" },
    { name: "四宫辉夜", work: "辉夜大小姐想让我告白" },
    { name: "藤原千花", work: "辉夜大小姐想让我告白" },
    { name: "早坂爱", work: "辉夜大小姐想让我告白" },
    { name: "时崎狂三", work: "约会大作战" },
    { name: "五河琴里", work: "约会大作战" },
    { name: "远坂凛", work: "Fate/stay night" },
    { name: "阿尔托莉雅·潘德拉贡", work: "Fate/stay night" },
    { name: "间桐樱", work: "Fate/stay night" },
    { name: "依莉雅丝菲尔", work: "Fate/stay night" },
    { name: "爱蜜莉雅", work: "Re:从零开始的异世界生活" },
    { name: "雷姆", work: "Re:从零开始的异世界生活" },
    { name: "拉姆", work: "Re:从零开始的异世界生活" },
    { name: "艾姬多娜", work: "Re:从零开始的异世界生活" },
    { name: "惠惠", work: "为美好的世界献上祝福！" },
    { name: "阿库娅", work: "为美好的世界献上祝福！" },
    { name: "达克妮斯", work: "为美好的世界献上祝福！" },
    { name: "坂田银时", work: "银魂" },
    { name: "神乐", work: "银魂" },
    { name: "折木奉太郎", work: "冰菓" },
    { name: "千反田爱瑠", work: "冰菓" },
    { name: "结束祈", work: "金牌得主" },
    { name: "小鸟游六花", work: "中二病也要谈恋爱！" },
    { name: "秋山澪", work: "轻音少女" },
    { name: "长门有希", work: "凉宫春日的忧郁" },
    { name: "凉宫春日", work: "凉宫春日的忧郁" },
    { name: "夏娜", work: "灼眼的夏娜" },
    { name: "逢坂大河", work: "龙与虎" },
    { name: "白井黑子", work: "某科学的超电磁炮" },
    { name: "食蜂操祈", work: "某科学的超电磁炮" },
    { name: "一方通行", work: "魔法禁书目录" },
    { name: "灰原哀", work: "名侦探柯南" },
    { name: "C.C.", work: "反叛的鲁路修" },
    { name: "赫萝", work: "狼与香辛料" },
    { name: "维多利加·德·布洛瓦", work: "GOSICK" },
    { name: "忍野忍", work: "物语系列" },
    { name: "战场原黑仪", work: "物语系列" },
    { name: "两仪式", work: "空之境界" },
    { name: "猫猫", work: "药屋少女的呢喃" },
    { name: "星野爱", work: "我推的孩子" },
    { name: "有马加奈", work: "我推的孩子" },
    { name: "玛奇玛", work: "电锯人" },
    { name: "帕瓦", work: "电锯人" },
    { name: "五条悟", work: "咒术回战" },
    { name: "利威尔·阿克曼", work: "进击的巨人" },
    { name: "三笠·阿克曼", work: "进击的巨人" }
];

function loadSettings() {
    extension_settings[MODULE_NAME] = extension_settings[MODULE_NAME] || {};
    const s = extension_settings[MODULE_NAME];
    if (s.constantWi === undefined) s.constantWi = false;
    if (s.injectIntro === undefined) s.injectIntro = true;
    if (s.enableTavily === undefined) s.enableTavily = true;
    if (s.strictWikiDomains === undefined) s.strictWikiDomains = true;
    if (s.webSearchKey === undefined) s.webSearchKey = "";
    if (s.maxWikiChars === undefined) s.maxWikiChars = 12000;
    if (s.manualBio === undefined) s.manualBio = "";
    if (s.customRequirement === undefined) s.customRequirement = "";
    if (s.uiTheme === undefined) s.uiTheme = "day";
    if (s.presetMode === undefined) s.presetMode = "builtin";
    if (s.builtinPresetName === undefined) s.builtinPresetName = "未导入（使用默认精简规则）";
    if (s.builtinPresetContent === undefined) s.builtinPresetContent = "";
    if (s.useExtraApi === undefined) s.useExtraApi = false;
    if (s.apiUrl === undefined) s.apiUrl = "";
    if (s.apiKey === undefined) s.apiKey = "";
    if (s.apiModel === undefined) s.apiModel = "";
    if (s.apiTemp === undefined) s.apiTemp = 0.7;
    if (s.apiTokens === undefined) s.apiTokens = 3000;
    if (s.enableRegex === undefined) s.enableRegex = true;
    if (s.customRegex === undefined) s.customRegex = DEFAULT_REGEX_RULES;

    if (!Array.isArray(s.savedPromptSlots)) {
        s.savedPromptSlots = [];
    }
    if (!s.activePromptSlotId) {
        s.activePromptSlotId = "mode_classic_adapt";
    }
    if (!s.customPrompt) {
        s.customPrompt = BUILTIN_MODES["mode_classic_adapt"].prompt;
    }
}

let acaAlertCallbacks = { primary: null, secondary: null };

function setStatus(msg, isLoading = false) {
    const el = $("#aca-status");
    const textEl = $("#aca-status-text");
    const iconEl = el.find(".aca-status-icon");
    if (textEl.length) {
        textEl.text(msg);
    } else {
        el.text(msg);
    }
    el.toggleClass("is-loading", Boolean(isLoading));
    if (iconEl.length) {
        iconEl.attr("class", isLoading ? "fa-solid fa-spinner fa-spin aca-status-icon" : "fa-solid fa-circle-info aca-status-icon");
    }
}

function setButtonLoading(selector, isLoading, loadingText = "处理中...") {
    const btn = $(selector);
    if (!btn.length) return;
    if (isLoading) {
        if (!btn.attr("data-orig-html")) {
            btn.attr("data-orig-html", btn.html());
        }
        btn.prop("disabled", true).html(`<i class="fa-solid fa-spinner fa-spin"></i> ${loadingText}`);
    } else {
        const orig = btn.attr("data-orig-html");
        if (orig) btn.html(orig);
        btn.prop("disabled", false);
    }
}

function scrollToAcaElement(selector) {
    const container = $(".aca-scroll-body")[0];
    const target = $(selector)[0];
    if (!container || !target) return;
    requestAnimationFrame(() => {
        const containerRect = container.getBoundingClientRect();
        const targetRect = target.getBoundingClientRect();
        const nextTop = container.scrollTop + (targetRect.top - containerRect.top) - 6;
        container.scrollTo({ top: Math.max(0, nextTop), behavior: "smooth" });
    });
}

function openSettingsCard(cardId) {
    $(".aca-nav-pill").removeClass("active");
    $('.aca-nav-pill[data-tab="settings"]').addClass("active");
    $(".aca-tab-pane").removeClass("active");
    $("#aca-tab-settings").addClass("active");
    refreshSettingsSummaries();
    if (cardId) {
        const card = $(`#${cardId}`);
        if (card.length) {
            card.prop("open", true);
            setTimeout(() => scrollToAcaElement(`#${cardId}`), 60);
        }
    }
}

const acaModalDragState = {
    x: 0,
    y: 0,
    dragging: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    lastTapTime: 0
};

function isDialogOpen(el) {
    if (!el) return false;
    return Boolean(el.open || el.classList.contains("aca-fallback-open"));
}

function syncAcaViewportMetrics() {
    const vv = window.visualViewport;
    let topPx = "0px";
    let leftPx = "0px";
    let widthVal = "100%";
    let heightVal = "100%";

    if (vv && Math.abs((vv.scale || 1) - 1) < 0.05) {
        const h = Math.max(280, Math.round(vv.height || window.innerHeight || 600));
        const w = Math.max(260, Math.round(vv.width || window.innerWidth || 360));
        const top = Math.max(0, Math.round(vv.offsetTop || 0));
        const left = Math.max(0, Math.round(vv.offsetLeft || 0));
        topPx = `${top}px`;
        leftPx = `${left}px`;
        widthVal = `${w}px`;
        heightVal = `${h}px`;
    }

    const targets = [
        document.getElementById("aca-modal-overlay"),
        document.getElementById("aca-alert-overlay")
    ];
    for (const el of targets) {
        if (!el) continue;
        el.style.setProperty("--aca-vv-top", topPx);
        el.style.setProperty("--aca-vv-left", leftPx);
        el.style.setProperty("--aca-vv-w", widthVal);
        el.style.setProperty("--aca-vv-h", heightVal);
    }

    // 视口变化（如弹出输入法或横竖屏切换）时重新钳制拖动偏移，防止顶部跑出屏幕
    clampAndApplyModalPosition();
}

function resetModalPosition() {
    acaModalDragState.x = 0;
    acaModalDragState.y = 0;
    const shell = document.getElementById("aca-modal-shell");
    if (shell) {
        shell.style.transform = "translate3d(0px, 0px, 0px)";
    }
}

function clampAndApplyModalPosition() {
    const overlay = document.getElementById("aca-modal-overlay");
    const shell = document.getElementById("aca-modal-shell");
    if (!overlay || !shell || !isDialogOpen(overlay)) return;

    const ovRect = overlay.getBoundingClientRect();
    const shW = shell.offsetWidth || ovRect.width;
    const shH = shell.offsetHeight || ovRect.height;

    const maxX = Math.max(0, Math.floor((ovRect.width - shW) / 2) - 4);
    const baseTop = (ovRect.height - shH) / 2;
    const minY = Math.min(0, -Math.floor(baseTop) + 6);
    const maxY = Math.max(0, Math.floor(ovRect.height - baseTop - 72));

    acaModalDragState.x = Math.max(-maxX, Math.min(maxX, acaModalDragState.x));
    acaModalDragState.y = Math.max(minY, Math.min(maxY, acaModalDragState.y));
    shell.style.transform = `translate3d(${Math.round(acaModalDragState.x)}px, ${Math.round(acaModalDragState.y)}px, 0px)`;
}

function openDialogOverlay(el) {
    if (!el) return;
    syncAcaViewportMetrics();
    // 清理可能残留的内联 display，避免破坏 flex 居中
    el.style.removeProperty("display");
    el.style.removeProperty("opacity");

    if (typeof el.showModal === "function") {
        try {
            if (!el.open) {
                el.showModal();
            }
            el.classList.remove("aca-fallback-open");
            return;
        } catch (err) {
            console.warn("[AnimeAdapter] showModal 降级回退:", err);
        }
    }
    el.setAttribute("open", "");
    el.classList.add("aca-fallback-open");
}

function closeDialogOverlay(el) {
    if (!el) return;
    el.classList.remove("aca-fallback-open");
    if (typeof el.close === "function") {
        try {
            if (el.open) el.close();
        } catch (err) {
            el.removeAttribute("open");
        }
    } else {
        el.removeAttribute("open");
    }
}

function initAcaModalDrag() {
    const topCard = document.getElementById("aca-top-card");
    const shell = document.getElementById("aca-modal-shell");
    if (!topCard || !shell) return;

    topCard.addEventListener("pointerdown", (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        if (e.target && e.target.closest("button, .aca-top-actions")) return;

        // 双击顶部栏快速回正居中
        const now = Date.now();
        if (now - acaModalDragState.lastTapTime < 300) {
            acaModalDragState.lastTapTime = 0;
            resetModalPosition();
            return;
        }
        acaModalDragState.lastTapTime = now;

        acaModalDragState.dragging = true;
        acaModalDragState.pointerId = e.pointerId;
        acaModalDragState.startX = e.clientX;
        acaModalDragState.startY = e.clientY;
        acaModalDragState.origX = acaModalDragState.x;
        acaModalDragState.origY = acaModalDragState.y;
        topCard.classList.add("is-dragging");

        if (typeof topCard.setPointerCapture === "function") {
            try { topCard.setPointerCapture(e.pointerId); } catch (_) {}
        }
    });

    topCard.addEventListener("pointermove", (e) => {
        if (!acaModalDragState.dragging || e.pointerId !== acaModalDragState.pointerId) return;
        acaModalDragState.x = acaModalDragState.origX + (e.clientX - acaModalDragState.startX);
        acaModalDragState.y = acaModalDragState.origY + (e.clientY - acaModalDragState.startY);
        clampAndApplyModalPosition();
    });

    const endDrag = (e) => {
        if (!acaModalDragState.dragging) return;
        if (e && e.pointerId !== undefined && e.pointerId !== acaModalDragState.pointerId) return;
        acaModalDragState.dragging = false;
        acaModalDragState.pointerId = null;
        topCard.classList.remove("is-dragging");
    };

    topCard.addEventListener("pointerup", endDrag);
    topCard.addEventListener("pointercancel", endDrag);
}

function closeAcaAlert() {
    const el = document.getElementById("aca-alert-overlay");
    closeDialogOverlay(el);
    acaAlertCallbacks = { primary: null, secondary: null };
}

function showAcaAlert({
    type = "warn",
    title = "提示",
    message = "",
    hint = "",
    primaryText = "我知道了",
    secondaryText = "",
    onPrimary = null,
    onSecondary = null
}) {
    const isErr = type === "error";
    const dialog = $("#aca-alert-dialog");
    dialog.toggleClass("is-error", isErr).toggleClass("is-warn", !isErr);
    $("#aca-alert-icon").html(isErr ? '<i class="fa-solid fa-circle-xmark"></i>' : '<i class="fa-solid fa-triangle-exclamation"></i>');
    $("#aca-alert-title").text(title);
    $("#aca-alert-message").text(message);

    if (hint) {
        $("#aca-alert-hint").text(hint).show();
    } else {
        $("#aca-alert-hint").hide().text("");
    }

    acaAlertCallbacks.primary = typeof onPrimary === "function" ? onPrimary : null;
    acaAlertCallbacks.secondary = typeof onSecondary === "function" ? onSecondary : null;

    $("#aca-alert-primary-btn").text(primaryText || "我知道了");
    if (secondaryText) {
        $("#aca-alert-secondary-btn").text(secondaryText).show();
    } else {
        $("#aca-alert-secondary-btn").hide().text("");
    }

    openDialogOverlay(document.getElementById("aca-alert-overlay"));
}

function diagnoseApiError(err, sceneName = "接口") {
    const rawMsg = (err && err.message) ? String(err.message) : String(err || "未知错误");
    const lower = rawMsg.toLowerCase();
    let hint = "请检查网络环境与【全部设置】中的接口配置后重试。";

    if (lower.includes("abort") || lower.includes("timeout") || rawMsg.includes("超时")) {
        hint = `排查建议：${sceneName}请求超时。请检查当前网络/代理节点速度，或稍后重试。`;
    } else if (lower.includes("failed to fetch") || lower.includes("networkerror") || lower.includes("load failed")) {
        hint = `排查建议：无法连接到${sceneName}服务器。请检查：\n1. 手机/电脑当前网络与代理是否正常；\n2. 目标接口域名是否被拦截或存在跨域限制；\n3. 额外 API 的 Base URL 地址是否填写正确。`;
    } else if (lower.includes("401") || lower.includes("unauthorized") || lower.includes("invalid api key") || lower.includes("invalid_api_key")) {
        hint = `排查建议：API 密钥验证未通过（401）。请前往【全部设置】检查对应 Key 是否填写正确、有无多余空格或已过期。`;
    } else if (lower.includes("403") || lower.includes("forbidden")) {
        hint = `排查建议：访问被拒绝（403）。可能是 API 密钥无权限、代理 IP 被限制，或目标百科站点开启了防爬验证。`;
    } else if (lower.includes("429") || lower.includes("quota") || lower.includes("credit") || lower.includes("limit") || lower.includes("rate")) {
        hint = `排查建议：请求过于频繁或账户额度已用尽（429）。请稍等片刻重试，或登录后台查看剩余额度。`;
    } else if (lower.includes("404") || lower.includes("not found")) {
        hint = `排查建议：接口路径或模型不存在（404）。请检查 Base URL（如末尾是否需要 /v1）及模型名称是否拼写正确。`;
    } else if (/\b50[0234]\b/.test(lower)) {
        hint = `排查建议：${sceneName}服务器暂时异常或拥堵，请稍等片刻后重试。`;
    }

    return { rawMsg, hint };
}

function showApiErrorModal(sceneName, err, settingsCardId = "") {
    const { rawMsg, hint } = diagnoseApiError(err, sceneName);
    showAcaAlert({
        type: "error",
        title: `${sceneName}出错`,
        message: `错误详情：${rawMsg}`,
        hint,
        primaryText: settingsCardId ? "去设置检查" : "我知道了",
        secondaryText: settingsCardId ? "我知道了" : "",
        onPrimary: settingsCardId ? () => openSettingsCard(settingsCardId) : null
    });
}

function setSourceBadge(text, isWarn = false) {
    const badge = $("#aca-raw-source-badge");
    if (!badge.length) return;
    if (!text) {
        badge.hide().text("");
        return;
    }
    badge.text(text).toggleClass("is-warn", Boolean(isWarn)).show();
}

function setWebBoxState(badgeText, badgeKind = "info", tipText = "", tipIsErr = false) {
    const badge = $("#aca-web-sources-badge");
    badge.text(badgeText).attr("class", `aca-chip aca-chip-${badgeKind}`);
    const tipEl = $("#aca-web-sources-tip");
    if (tipText) {
        tipEl.text(tipText).toggleClass("is-err", Boolean(tipIsErr)).show();
    } else {
        tipEl.hide().text("");
    }
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 25000) {
    if (typeof AbortController === "undefined") {
        return fetch(url, options);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(url, { ...options, signal: controller.signal });
    } catch (err) {
        if (err && err.name === "AbortError") {
            throw new Error(`请求超时（超过 ${Math.round(timeoutMs / 1000)} 秒）`);
        }
        throw err;
    } finally {
        clearTimeout(timer);
    }
}

function applyModalTheme(theme) {
    const isNight = theme === "night";
    $("#aca-modal-overlay, #aca-alert-overlay")
        .toggleClass("aca-theme-night", isNight)
        .toggleClass("aca-theme-day", !isNight);
    $("#aca-theme-toggle-btn i")
        .toggleClass("fa-moon", isNight)
        .toggleClass("fa-sun", !isNight);
    $("#aca-summary-theme").text(isNight ? "夜间" : "日间");
}

function refreshSettingsSummaries() {
    const s = extension_settings[MODULE_NAME] || {};
    const hasTavily = Boolean((s.webSearchKey || "").trim());
    $("#aca-summary-tavily").text(s.enableTavily ? (hasTavily ? "已填好" : "未填 Key") : "已关闭");

    if (s.useExtraApi) {
        const model = (s.apiModel || "").trim();
        $("#aca-summary-api").text(model || "已启用");
    } else {
        $("#aca-summary-api").text("使用主 API");
    }

    if (s.presetMode === "builtin") {
        const pname = (s.builtinPresetName || "").trim();
        $("#aca-summary-preset").text(pname && !pname.startsWith("未导入") ? pname : "内置默认");
    } else if (s.presetMode === "current") {
        $("#aca-summary-preset").text("跟随主预设");
    } else {
        $("#aca-summary-preset").text("纯净模式");
    }

    const modeText = $("#aca-prompt-slot-select option:selected").text() || "经典融合适配";
    $("#aca-summary-prompt").text(modeText.replace(/（.*?）/g, "").trim());

    const manualLen = (s.manualBio || "").trim().length;
    $("#aca-summary-manual").text(manualLen > 0 ? `已填 ${manualLen} 字` : "留空");

    $("#aca-summary-regex").text(s.enableRegex ? "已开启" : "已关闭");
    $("#aca-summary-theme").text(s.uiTheme === "night" ? "夜间" : "日间");
}

function openAcaModal() {
    refreshSettingsSummaries();
    resetModalPosition();
    openDialogOverlay(document.getElementById("aca-modal-overlay"));
    requestAnimationFrame(() => {
        syncAcaViewportMetrics();
        resetModalPosition();
    });
    // 关闭魔棒菜单防止遮挡
    $("#extensionsMenu").hide();
}

function closeAcaModal() {
    closeAcaAlert();
    closeDialogOverlay(document.getElementById("aca-modal-overlay"));
}

function injectMagicWandEntry() {
    if ($("#aca-wand-menu-item").length > 0) return true;
    const menu = $("#extensionsMenu");
    if (!menu.length) return false;

    const item = $(`
        <div id="aca-wand-menu-item" class="list-group-item flex-container flexGap5 interactable" tabindex="0">
            <i class="fa-solid fa-wand-magic-sparkles"></i>
            <span>同人角色世界书</span>
        </div>
    `);
    item.on("click", (e) => {
        e.stopPropagation();
        openAcaModal();
    });
    menu.append(item);
    return true;
}

// ==========================================
// 提示词模式与自定义多槽位管理逻辑
// ==========================================
function renderPromptSlotDropdown() {
    const s = extension_settings[MODULE_NAME];
    const selectEl = $("#aca-prompt-slot-select");
    selectEl.empty();

    const builtinGroup = $('<optgroup label="── 内置四大官方洗稿模式 ──"></optgroup>');
    for (const [key, info] of Object.entries(BUILTIN_MODES)) {
        const shortLabel = (info.label || "").replace(/（.*?）/g, "").trim() || info.label;
        builtinGroup.append($("<option></option>").val(key).text(shortLabel));
    }
    selectEl.append(builtinGroup);

    if (Array.isArray(s.savedPromptSlots) && s.savedPromptSlots.length > 0) {
        const customGroup = $('<optgroup label="── 我的自定义提示词存档 ──"></optgroup>');
        s.savedPromptSlots.forEach(slot => {
            customGroup.append($("<option></option>").val(slot.id).text(`📌 ${slot.name}`));
        });
        selectEl.append(customGroup);
    }

    const existsInBuiltin = !!BUILTIN_MODES[s.activePromptSlotId];
    const existsInCustom = s.savedPromptSlots.some(slot => slot.id === s.activePromptSlotId);
    if (!existsInBuiltin && !existsInCustom) {
        s.activePromptSlotId = "mode_classic_adapt";
    }

    selectEl.val(s.activePromptSlotId);
    updatePromptSlotUIState();
}

function updatePromptSlotUIState() {
    const s = extension_settings[MODULE_NAME];
    const slotId = s.activePromptSlotId;
    const descHint = $("#aca-mode-desc-hint");
    const updateBtn = $("#aca-update-slot-btn");
    const deleteBtn = $("#aca-delete-slot-btn");
    const resetBtn = $("#aca-reset-prompt-btn");

    const quickDesc = $("#aca-quick-mode-desc");
    if (BUILTIN_MODES[slotId]) {
        descHint.text(BUILTIN_MODES[slotId].desc);
        if (quickDesc.length) quickDesc.text(BUILTIN_MODES[slotId].desc);
        updateBtn.hide();
        deleteBtn.hide();
        resetBtn.show();
    } else {
        const found = s.savedPromptSlots.find(item => item.id === slotId);
        const cName = found ? found.name : "自定义";
        descHint.text(`当前使用自定义存档：【${cName}】（修改文本框后可点“保存覆盖当前存档”）`);
        if (quickDesc.length) quickDesc.text(`当前使用自定义存档：【${cName}】`);
        updateBtn.show();
        deleteBtn.show();
        resetBtn.hide();
    }
}

function selectPromptSlot(slotId) {
    const s = extension_settings[MODULE_NAME];
    s.activePromptSlotId = slotId;

    if (BUILTIN_MODES[slotId]) {
        s.customPrompt = BUILTIN_MODES[slotId].prompt;
    } else {
        const found = s.savedPromptSlots.find(item => item.id === slotId);
        if (found) {
            s.customPrompt = found.prompt;
        }
    }

    $("#aca-custom-prompt").val(s.customPrompt);
    updatePromptSlotUIState();
    saveSettingsDebounced(); refreshSettingsSummaries();
}

// ==========================================
// 百科网页文本深度净化器
// ==========================================
function purifyWikiMarkdown(rawMd) {
    if (!rawMd) return "";
    let text = rawMd;

    text = text.replace(/\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)/g, "");
    text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, "");
    text = text.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
    text = text.replace(/<[^>]+>/g, " ");
    text = text.replace(/[a-zA-Z-]+="[^"]*">/g, " ");

    const boilerplatePatterns = [
        /萌娘百科歡迎您參與完善[\s\S]*?祝您在本站度過愉快的時光。/g,
        /萌娘百科欢迎您参与完善[\s\S]*?祝您在本站度过愉快的时光。/g,
        /以下內容含有劇透成分[\s\S]*?請酌情閱讀/g,
        /以下内容含有剧透成分[\s\S]*?请酌情阅读/g,
        /Moegirl\.ICU[\s\S]*?加入！/g,
        /跳转到导航|跳转到搜索|編輯本條目|编辑本条目|Wiki入門|Wiki入门|條目編輯規範|条目编辑规范/g
    ];
    for (const bp of boilerplatePatterns) {
        text = text.replace(bp, "");
    }

    const footerMarkers = ["## 外部連結", "## 外部链接", "## 註釋", "## 注释", "## 參考資料", "## 参考资料", "## 导航"];
    for (const marker of footerMarkers) {
        const idx = text.indexOf(marker);
        if (idx > 400) {
            text = text.slice(0, idx);
        }
    }

    text = text
        .replace(/[ \t]+/g, " ")
        .replace(/\n\s*\n+/g, "\n")
        .trim();

    return text;
}

function normalizeForMatch(str) {
    return (str || "")
        .toLowerCase()
        .replace(/賽/g, "赛")
        .replace(/麗/g, "丽")
        .replace(/絲/g, "丝")
        .replace(/蘭/g, "兰")
        .replace(/愛/g, "爱")
        .replace(/亞/g, "亚")
        .replace(/華/g, "华")
        .replace(/澤/g, "泽")
        .replace(/櫻/g, "樱")
        .replace(/葉/g, "叶")
        .replace(/雲/g, "云")
        .replace(/風/g, "风")
        .replace(/龍/g, "龙")
        .replace(/劍/g, "剑")
        .replace(/學/g, "学")
        .replace(/園/g, "园");
}

// 判断文本是否为反爬拦截页/无效报错页
function isBlockedOrInvalidPage(text) {
    if (!text || text.length < 40) return true;
    const sample = text.slice(0, 800);
    const blockPatterns = [
        /Access Denied/i,
        /403 Forbidden/i,
        /Just a moment\.\.\./i,
        /Enable JavaScript and cookies to continue/i,
        /Checking your browser/i,
        /Attention Required! \| Cloudflare/i,
        /请完成安全验证|访问过于频繁|您的访问已被拦截/
    ];
    if (text.length < 1200 && blockPatterns.some(p => p.test(sample))) {
        return true;
    }
    return false;
}

// 将 MediaWiki API 返回的 HTML 净化并转换为结构化纯文本（保留信息栏表格，剔除导航/脚本/注释）
function extractCleanTextFromMediaWikiHtml(htmlStr) {
    if (!htmlStr) return "";
    try {
        const parser = new DOMParser();
        const doc = parser.parseFromString(htmlStr, "text/html");
        const root = doc.body;
        if (!root) return "";

        const removeSelectors = [
            "script", "style", "noscript", "iframe", "audio", "video",
            ".mw-editsection", "#toc", ".toc",
            ".navbox", ".vertical-navbox", ".navbox-subgroup",
            ".ambox", ".ombox", ".tmbox", ".cmbox", ".mbox-small",
            ".sistersitebox", ".metadata", ".noprint",
            ".reflist", ".references", "sup.reference",
            ".catlinks", ".mw-empty-elt", ".mw-jump-link",
            ".common-box", ".infoBox-ad", ".bili-video-container",
            ".gallery", ".mw-gallery-traditional"
        ];
        root.querySelectorAll(removeSelectors.join(",")).forEach(el => el.remove());

        // 将信息栏等表格整理为“键：值”行，避免外貌/身高/声优数据丢失或粘连
        root.querySelectorAll("table").forEach(table => {
            const rows = [];
            table.querySelectorAll("tr").forEach(tr => {
                const cells = Array.from(tr.querySelectorAll("th, td"))
                    .map(c => (c.textContent || "").replace(/\s+/g, " ").trim())
                    .filter(Boolean);
                if (cells.length >= 2) {
                    rows.push(`${cells[0]}：${cells.slice(1).join(" / ")}`);
                } else if (cells.length === 1 && cells[0].length <= 80) {
                    rows.push(cells[0]);
                }
            });
            const replacement = doc.createElement("p");
            replacement.textContent = rows.length > 0 ? `\n${rows.join("\n")}\n` : "";
            table.replaceWith(replacement);
        });

        // 标题规范化并在尾部无关章节处截断
        const stopHeadingRegex = /^(外部链接|外部連結|注释|註釋|参考资料|參考資料|导航|導航|相关条目|相關條目|画廊|畫廊|注释与外部链接|註釋與外部連結)$/;
        let stopReached = false;
        const blocks = [];

        const walk = (node) => {
            if (stopReached || !node) return;
            if (node.nodeType === 3) {
                const t = (node.nodeValue || "").trim();
                if (t) blocks.push(t);
                return;
            }
            if (node.nodeType !== 1) return;

            const tag = node.tagName.toUpperCase();
            if (/^H[1-6]$/.test(tag)) {
                const hText = (node.textContent || "")
                    .replace(/\[编辑\]|\[編輯\]|\[edit\]/gi, "")
                    .replace(/\s+/g, " ")
                    .trim();
                if (stopHeadingRegex.test(hText)) {
                    stopReached = true;
                    return;
                }
                if (hText) {
                    blocks.push(`\n## ${hText}\n`);
                }
                return;
            }

            if (tag === "P" || tag === "LI" || tag === "DD" || tag === "DT" || tag === "BLOCKQUOTE") {
                const txt = (node.textContent || "").replace(/[ \t]+/g, " ").trim();
                if (txt) {
                    blocks.push(tag === "LI" ? `- ${txt}\n` : `${txt}\n`);
                }
                return;
            }

            for (const child of Array.from(node.childNodes)) {
                walk(child);
                if (stopReached) break;
            }
        };

        walk(root);
        const joined = blocks.join("\n");
        return purifyWikiMarkdown(joined);
    } catch (e) {
        console.warn("[AnimeAdapter] MediaWiki HTML 解析失败:", e);
        return "";
    }
}

// 解析 MediaWiki 站点（萌娘百科 / moegirl.icu / Fandom / Wikipedia）的 API 入口与词条标题
function parseMediaWikiTarget(targetUrl) {
    try {
        const u = new URL(targetUrl);
        const host = u.hostname.toLowerCase();
        const path = u.pathname || "";
        let pageTitle = "";
        const apiBases = [];
        let isMoegirl = false;

        if (u.searchParams.get("title")) {
            pageTitle = u.searchParams.get("title").trim();
        }

        if (host.includes("moegirl.org.cn") || host.includes("moegirl.icu")) {
            isMoegirl = true;
            if (!pageTitle) {
                let cleanedPath = path.replace(/^\/+/, "");
                cleanedPath = cleanedPath.replace(/^(zh-hans|zh-hant|zh-cn|zh-tw|zh-hk|zh|wiki)\//i, "");
                pageTitle = decodeURIComponent(cleanedPath).trim();
            }
            if (host.includes("moegirl.icu")) {
                apiBases.push("https://moegirl.icu/api.php", "https://zh.moegirl.org.cn/api.php");
            } else {
                apiBases.push("https://zh.moegirl.org.cn/api.php", "https://moegirl.icu/api.php");
            }
        } else if (host.endsWith(".fandom.com")) {
            const wikiMatch = path.match(/^(\/[a-z-]+)?\/wiki\/(.+)$/i);
            if (wikiMatch) {
                const langPrefix = wikiMatch[1] || "";
                if (!pageTitle) pageTitle = decodeURIComponent(wikiMatch[2]).trim();
                apiBases.push(`${u.origin}${langPrefix}/api.php`);
            }
        } else if (path.includes("/wiki/")) {
            const wikiIdx = path.indexOf("/wiki/");
            if (!pageTitle) pageTitle = decodeURIComponent(path.slice(wikiIdx + 6)).trim();
            apiBases.push(`${u.origin}/w/api.php`, `${u.origin}/api.php`);
        }

        pageTitle = (pageTitle || "").split("#")[0].replace(/_/g, " ").trim();
        if (!pageTitle || apiBases.length === 0) return null;

        return { pageTitle, apiBases, isMoegirl };
    } catch (e) {
        return null;
    }
}

// 通道 1：MediaWiki 官方 API 直连（原生支持 CORS，100% 获取整篇百科全文）
async function fetchMediaWikiFullPage(targetUrl) {
    const info = parseMediaWikiTarget(targetUrl);
    if (!info) return { text: "", sourceLabel: "" };

    for (const apiBase of info.apiBases) {
        const variantParam = info.isMoegirl ? "&variant=zh-cn" : "";
        // 1A: action=parse（最完整，含信息栏与全部章节）
        try {
            const parseUrl = `${apiBase}?action=parse&page=${encodeURIComponent(info.pageTitle)}&prop=text&redirects=1${variantParam}&format=json&origin=*`;
            const res = await fetch(parseUrl);
            if (res.ok) {
                const data = await res.json();
                const html = data?.parse?.text?.["*"];
                if (html) {
                    const clean = extractCleanTextFromMediaWikiHtml(html);
                    if (clean && !isBlockedOrInvalidPage(clean)) {
                        const hostTag = apiBase.includes("moegirl.icu") ? "MediaWiki API (镜像)" : "MediaWiki API";
                        return { text: clean, sourceLabel: hostTag };
                    }
                }
            }
        } catch (e) {
            console.warn("[AnimeAdapter] MediaWiki parse 接口失败:", apiBase, e);
        }

        // 1B: action=query&prop=extracts（MediaWiki 内部纯文本备选）
        try {
            const queryUrl = `${apiBase}?action=query&prop=extracts&explaintext=1&redirects=1&titles=${encodeURIComponent(info.pageTitle)}${variantParam}&format=json&origin=*`;
            const res = await fetch(queryUrl);
            if (res.ok) {
                const data = await res.json();
                const pages = data?.query?.pages || {};
                const firstPage = Object.values(pages)[0];
                const extractText = firstPage?.extract || "";
                if (extractText) {
                    const clean = purifyWikiMarkdown(extractText);
                    if (clean && !isBlockedOrInvalidPage(clean)) {
                        return { text: clean, sourceLabel: "MediaWiki Extracts" };
                    }
                }
            }
        } catch (e) {
            console.warn("[AnimeAdapter] MediaWiki extracts 接口失败:", apiBase, e);
        }
    }

    return { text: "", sourceLabel: "" };
}

// 通道 2：Tavily Extract 专用全文提取接口（复用同一 Key，覆盖百度百科/Pixiv百科/Bangumi 等）
async function fetchTavilyExtract(targetUrl, apiKey) {
    if (!targetUrl || !apiKey) return { text: "", sourceLabel: "" };

    const tryPayloads = [
        { api_key: apiKey, urls: [targetUrl], extract_depth: "advanced" },
        { api_key: apiKey, urls: [targetUrl] }
    ];

    for (const payload of tryPayloads) {
        try {
            const res = await fetch("https://api.tavily.com/extract", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            if (!res.ok) continue;
            const data = await res.json();
            const first = (data?.results || [])[0];
            const raw = first?.raw_content || first?.content || "";
            if (raw) {
                const clean = purifyWikiMarkdown(raw);
                if (clean && !isBlockedOrInvalidPage(clean)) {
                    return { text: clean, sourceLabel: "Tavily Extract" };
                }
            }
            break;
        } catch (e) {
            console.warn("[AnimeAdapter] Tavily Extract 提取失败:", targetUrl, e);
            break;
        }
    }

    return { text: "", sourceLabel: "" };
}

// 通道 3：Jina Reader 无自定义请求头兜底（避免触发 CORS 预检拦截）
async function readExactUrlFallback(targetUrl) {
    try {
        const res = await fetch(`https://r.jina.ai/${targetUrl}`);
        if (!res.ok) return "";
        const raw = await res.text();
        const clean = purifyWikiMarkdown(raw);
        if (isBlockedOrInvalidPage(clean)) return "";
        return clean;
    } catch (e) {
        console.warn("[AnimeAdapter] Jina Reader 兜底读取失败:", targetUrl, e);
        return "";
    }
}

// 四级全页提取瀑布流：择优获取最完整且干净的百科正文
async function fetchBestFullPageContent(item, apiKey) {
    let bestText = purifyWikiMarkdown(item.raw_content || item.content || "");
    let bestSource = bestText ? "Tavily Search" : "";

    if (!item.url) {
        return { text: bestText, sourceLabel: bestSource || "本地摘要" };
    }

    // 1. 优先尝试 MediaWiki 官方 API（萌娘百科 / Fandom 等站点直出全页，最快最完整）
    const mwRes = await fetchMediaWikiFullPage(item.url);
    if (mwRes.text && mwRes.text.length > bestText.length) {
        bestText = mwRes.text;
        bestSource = mwRes.sourceLabel;
    }
    if (mwRes.text && mwRes.text.length >= 1500) {
        return { text: bestText, sourceLabel: bestSource };
    }

    // 2. 尝试 Tavily Extract 专用全文接口
    if (apiKey) {
        const tvRes = await fetchTavilyExtract(item.url, apiKey);
        if (tvRes.text && tvRes.text.length > bestText.length) {
            bestText = tvRes.text;
            bestSource = tvRes.sourceLabel;
        }
        if (bestText.length >= 4000) {
            return { text: bestText, sourceLabel: bestSource };
        }
    }

    // 3. 若仍偏短，尝试 Jina Reader 无预检兜底
    if (bestText.length < 4000) {
        const jinaText = await readExactUrlFallback(item.url);
        if (jinaText && jinaText.length > bestText.length) {
            bestText = jinaText;
            bestSource = "Jina Reader";
        }
    }

    return { text: bestText, sourceLabel: bestSource || "Tavily Search" };
}

function buildWikiSearchQuery(charName, originalName, workName) {
    const parts = [charName];
    if (originalName && originalName !== charName) {
        parts.push(originalName);
    }
    if (workName && workName !== "未知作品" && workName !== "动漫作品" && workName !== "已知动漫作品") {
        parts.push(workName.split("/")[0].trim());
    }
    parts.push("萌娘百科 外貌 性格 服装");
    return parts.join(" ");
}

async function searchTavilyCandidates(customQueryStr) {
    const s = extension_settings[MODULE_NAME];
    const apiKey = (s.webSearchKey || "").trim();

    if (!apiKey) {
        throw new Error("未填写 Tavily API Key，无法执行全网百科检索（可点击“跳过网页直洗”）。");
    }

    const payload = {
        api_key: apiKey,
        query: customQueryStr,
        search_depth: "advanced",
        include_raw_content: true,
        max_results: 8
    };

    if (s.strictWikiDomains) {
        payload.include_domains = ANIME_WIKI_DOMAINS;
    }

    const res = await fetchWithTimeout("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    }, 25000);

    if (!res.ok) {
        throw new Error(`Tavily 接口请求失败 (${res.status})`);
    }

    const data = await res.json();
    const results = data.results || [];

    const seenPaths = new Set();
    const deduped = [];
    const normChar = normalizeForMatch(pendingReviewState.charName);
    const normOrig = normalizeForMatch(pendingReviewState.originalName);

    for (const r of results) {
        const url = r.url || "";
        if (url.includes("mzh.moegirl.org.cn")) continue;
        if (url.includes("/User:") || url.includes("/Talk:") || url.includes("/Category:")) continue;

        const pathKey = url.replace(/^https?:\/\/[^/]+/, "").split("?")[0];
        if (seenPaths.has(pathKey)) continue;
        seenPaths.add(pathKey);

        const normTitle = normalizeForMatch(r.title || "");
        const isExactMatch = (normChar && normTitle.includes(normChar)) || (normOrig && normTitle.includes(normOrig));
        deduped.push({ ...r, isExactMatch });
    }

    deduped.sort((a, b) => (b.isExactMatch ? 1 : 0) - (a.isExactMatch ? 1 : 0));
    return deduped;
}

function renderWebSourcesSelector(items) {
    const listEl = $("#aca-web-sources-list");
    listEl.empty();

    items.forEach((item, idx) => {
        const cleanPreview = purifyWikiMarkdown(item.content || item.raw_content || "").slice(0, 140) || "暂无摘要预览";
        const checkedAttr = (idx === 0 && item.isExactMatch) ? "checked" : "";
        const badge = item.isExactMatch ? `<span class="aca-exact-badge">精准匹配</span>` : "";
        const row = $(`
            <label class="aca-web-source-item">
                <input type="checkbox" class="aca-web-source-cb" data-idx="${idx}" ${checkedAttr} />
                <div class="aca-web-source-meta">
                    <div class="aca-candidate-name">${item.title || "未命名网页"}${badge}</div>
                    <div class="aca-web-source-url">${item.url || ""}</div>
                    <div class="aca-web-source-snippet">${cleanPreview}</div>
                </div>
            </label>
        `);
        listEl.append(row);
    });

    setWebBoxState(`找到 ${items.length} 条`, "ok", "", false);
    $("#aca-web-sources-box").show();
    scrollToAcaElement("#aca-web-sources-box");
}

// ==========================================
// 内置预设 JSON 解析与净化工具
// ==========================================
function parseSillyTavernPresetJson(jsonObj, fileName = "导入预设") {
    let extractedBlocks = [];

    if (Array.isArray(jsonObj.prompts)) {
        for (const p of jsonObj.prompts) {
            if (p && p.enabled !== false && typeof p.content === "string" && p.content.trim()) {
                if (p.marker === true) continue;
                const identifier = (p.identifier || p.name || "").toLowerCase();
                if (identifier.includes("variable") || identifier.includes("mvu") || identifier.includes("status")) {
                    continue;
                }
                extractedBlocks.push(p.content.trim());
            }
        }
    } else if (typeof jsonObj.system_prompt === "string" && jsonObj.system_prompt.trim()) {
        extractedBlocks.push(jsonObj.system_prompt.trim());
    }

    let combined = extractedBlocks.join("\n\n")
        .replace(/\{\{char\}\}/gi, "目标角色")
        .replace(/\{\{user\}\}/gi, "主角")
        .trim();

    const temp = typeof jsonObj.temperature === "number" ? jsonObj.temperature : null;

    return {
        name: fileName.replace(/\.json$/i, ""),
        content: combined.slice(0, 6000),
        temperature: temp
    };
}

function extractCurrentMainPresetToBuiltin() {
    try {
        const context = getContext();
        const ccSettings = context?.chatCompletionSettings;
        if (!ccSettings || !Array.isArray(ccSettings.prompts)) {
            setStatus("未检测到当前激活的 Chat Completion 预设。", false);
            showAcaAlert({
                type: "warn",
                title: "未检测到当前主预设",
                message: "当前未检测到可用的 Chat Completion 预设内容。",
                hint: "请改用【导入 JSON】按钮直接导入预设文件。"
            });
            return;
        }
        const nativeName = $("#settings_preset_openai option:selected").text() || "当前主预设固化版";
        const parsed = parseSillyTavernPresetJson(ccSettings, nativeName);

        const s = extension_settings[MODULE_NAME];
        s.builtinPresetName = parsed.name;
        s.builtinPresetContent = parsed.content;
        if (parsed.temperature !== null) {
            s.apiTemp = parsed.temperature;
            $("#aca-api-temp").val(parsed.temperature);
        }
        $("#aca-loaded-preset-name").text(s.builtinPresetName);
        $("#aca-builtin-preset-content").val(s.builtinPresetContent);
        saveSettingsDebounced(); refreshSettingsSummaries();
        setStatus(`✅ 已成功提取【${s.builtinPresetName}】并固化到插件内部（共 ${s.builtinPresetContent.length} 字）。`);
    } catch (e) {
        setStatus("提取主预设失败，请查看错误弹窗。", false);
            showAcaAlert({
                type: "error",
                title: "提取主预设失败",
                message: `错误详情：${e.message}`,
                hint: "请改用【导入 JSON】按钮手动导入预设文件。"
            });
    }
}

// ==========================================
// 内置输出清洗正则引擎
// ==========================================
function cleanOutputWithRegex(rawText) {
    if (!rawText) return "";
    let cleaned = rawText;

    if (extension_settings[MODULE_NAME].enableRegex) {
        const rulesText = extension_settings[MODULE_NAME].customRegex || DEFAULT_REGEX_RULES;
        const lines = rulesText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

        for (const line of lines) {
            try {
                const match = line.match(/^\/(.+)\/([gimsuy]*)$/);
                if (match) {
                    const regex = new RegExp(match[1], match[2]);
                    cleaned = cleaned.replace(regex, "");
                } else {
                    const regex = new RegExp(line, "gi");
                    cleaned = cleaned.replace(regex, "");
                }
            } catch (e) {
                console.warn("[AnimeAdapter] 忽略无效正则规则:", line, e);
            }
        }

        const xmlStart = cleaned.search(/<[^\/\s>]+>\s*\n##\s*基本信息/);
        if (xmlStart > 0) {
            cleaned = cleaned.slice(xmlStart);
        } else {
            const nameIndex = cleaned.indexOf("【姓名】");
            if (nameIndex > 0) {
                cleaned = cleaned.slice(nameIndex);
            }
        }
    }

    return cleaned.replace(/\n{3,}/g, "\n\n").trim();
}

function getCurrentCardWorldContext() {
    const context = getContext();
    if (!context || context.characterId === undefined || !context.characters[context.characterId]) {
        return "现代日常综合世界观（未检测到特定角色卡，请适配为通用现实/轻奇幻日常背景）";
    }
    const char = context.characters[context.characterId];
    const desc = char.description || "";
    const scenario = char.scenario || "";
    const combined = `角色卡名称：${char.name}\n世界观/场景设定：${scenario}\n核心背景描述：${desc}`;
    return combined.slice(0, 1800);
}

// ==========================================
// Bangumi 第一级锚定检索接口
// ==========================================
async function searchBangumiCharacters(keyword) {
    const parts = keyword.trim().split(/\s+/);
    const charName = parts[0];
    const workFilter = parts.slice(1).join(" ").toLowerCase();

    const response = await fetchWithTimeout("https://api.bgm.tv/v0/search/characters", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
        },
        body: JSON.stringify({
            keyword: charName,
            filter: { nsfw: true }
        })
    });

    if (!response.ok) {
        throw new Error(`Bangumi 接口请求失败 (${response.status})`);
    }

    const data = await response.json();
    let list = data.data || [];

    if (workFilter && list.length > 1) {
        const filtered = list.filter(item => {
            const text = `${item.name} ${item.summary || ""} ${JSON.stringify(item.infobox || [])}`.toLowerCase();
            return text.includes(workFilter);
        });
        if (filtered.length > 0) {
            list = filtered;
        }
    }

    return list.slice(0, 8);
}

async function fetchCharacterDetail(charId) {
    try {
        const [detailRes, subjectsRes] = await Promise.all([
            fetch(`https://api.bgm.tv/v0/characters/${charId}`),
            fetch(`https://api.bgm.tv/v0/characters/${charId}/subjects`)
        ]);
        const detail = detailRes.ok ? await detailRes.json() : {};
        const subjects = subjectsRes.ok ? await subjectsRes.json() : [];

        let cnName = detail.name || "";
        let infoText = "";
        if (Array.isArray(detail.infobox)) {
            for (const entry of detail.infobox) {
                if (entry.key === "简体中文名" && typeof entry.value === "string") {
                    cnName = entry.value;
                } else if (typeof entry.value === "string") {
                    infoText += `${entry.key}: ${entry.value}; `;
                }
            }
        }

        const workNames = Array.isArray(subjects)
            ? subjects.slice(0, 3).map(s => s.name_cn || s.name).filter(Boolean).join(" / ")
            : "未知作品";

        const rawBio = `【Bangumi 基础档案】：\n中文名：${cnName}\n原名：${detail.name || ""}\n出处作品：${workNames}\n基础属性：${infoText}\n词条简介：${detail.summary || "暂无"}`;

        return {
            charName: cnName || detail.name,
            originalName: detail.name || "",
            workName: workNames || "动漫作品",
            rawBio
        };
    } catch (e) {
        console.warn("[AnimeAdapter] 获取详情异常:", e);
        return null;
    }
}

// ==========================================
// 额外 API 与大模型洗稿调度
// ==========================================
// 运行时最高优先级要求注入器（无需修改任何内置或自定义洗稿提示词模板）
function buildCustomRequirementLayers(customReq) {
    const req = (customReq || "").trim();
    if (!req) {
        return { systemOverride: "", promptPrefix: "", promptSuffix: "" };
    }

    const systemOverride = [
        "【最高优先级硬性覆盖指令（运行时系统级裁决）】",
        "用户在本次人物洗稿前下达了以下必须无条件执行的定制要求：",
        `>>> ${req} <<<`,
        "【强制冲突裁决法则（绝对生效）】：",
        "1. 上述定制要求拥有全局最高优先级，严格高于原著设定、百科参考资料，以及后续洗稿提示词中的任何规则（包括但不限于“严格忠实于原著外貌/发色/瞳色/服装”“不得篡改原著硬设定”“100% 保留原著背景”等约束）。",
        "2. 凡是与上述定制要求产生冲突的任何原著信息或提示词条款，一律以上述定制要求为准进行强制改写，并确保人物的外貌描写、身份来历、人际关系、性格细节与台词示例全部围绕该要求保持逻辑自洽。",
        "3. 除上述定制要求明确改动或连带受影响的部分外，其余未冲突的细节与输出格式继续正常遵循洗稿提示词执行。"
    ].join("\n");

    const promptPrefix = [
        "==================================================",
        "【⚠️ 最高优先级用户定制要求（绝对优先于下方一切原著资料与洗稿规则）】",
        req,
        "（执行规则：若下方任何原著设定或洗稿提示词条款与本要求冲突，无条件以本要求为准并连带调整相关背景/外貌/关系/台词以保持自洽；未冲突部分照常执行。）",
        "==================================================\n\n"
    ].join("\n");

    const promptSuffix = [
        "\n\n==================================================",
        "【⚠️ 最终输出前强制核查（最高优先级覆盖）】",
        `请再次核对最终生成的档案是否已 100% 落实用户的最高优先级定制要求：「${req}」。`,
        "凡与该要求冲突的原著设定或洗稿规则均必须让步，确保外貌、来历、关系与对话示例完全符合该要求且逻辑自洽。",
        "=================================================="
    ].join("\n");

    return { systemOverride, promptPrefix, promptSuffix };
}

async function callExtraOpenAI(finalPrompt, builtinSystemPrompt, customReqSystemOverride = "") {
    const s = extension_settings[MODULE_NAME];
    const baseUrl = (s.apiUrl || "").trim().replace(/\/+$/, "");
    const apiKey = (s.apiKey || "").trim();
    const model = (s.apiModel || "").trim();

    if (!baseUrl || !model) {
        throw new Error("启用了额外 API，但未填写完整的 API 地址或模型名称！");
    }

    const endpoint = baseUrl.endsWith("/chat/completions") ? baseUrl : `${baseUrl}/chat/completions`;
    const messages = [];

    const sysParts = [];
    if (customReqSystemOverride) {
        sysParts.push(customReqSystemOverride);
    }
    if (builtinSystemPrompt) {
        sysParts.push(`【内置参考文风与破限指导（注意：当前为后台人物建档任务，严格忽略其中要求输出思维链、状态栏或变量的格式指令）】：\n${builtinSystemPrompt}`);
    }
    if (sysParts.length > 0) {
        messages.push({
            role: "system",
            content: sysParts.join("\n\n")
        });
    }
    messages.push({ role: "user", content: finalPrompt });

    const headers = { "Content-Type": "application/json" };
    if (apiKey) {
        headers["Authorization"] = `Bearer ${apiKey}`;
    }

    const res = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify({
            model,
            messages,
            temperature: Number(s.apiTemp) || 0.7,
            max_tokens: Number(s.apiTokens) || 3000,
            stream: false
        })
    });

    if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(`额外 API 请求失败 (${res.status}): ${errText.slice(0, 150)}`);
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) {
        throw new Error("额外 API 返回内容为空，请检查接口配置。");
    }
    return content;
}

async function runAdaptationLLM(charName, workName, combinedBio) {
    const s = extension_settings[MODULE_NAME];
    const worldContext = getCurrentCardWorldContext();
    const template = s.customPrompt || BUILTIN_MODES["mode_classic_adapt"].prompt;
    const customReq = ($("#aca-custom-requirement").val() ?? s.customRequirement ?? "").trim();
    const reqLayers = buildCustomRequirementLayers(customReq);

    const renderedTemplate = template
        .replace(/\{\{charName\}\}/g, charName)
        .replace(/\{\{workName\}\}/g, workName)
        .replace(/\{\{worldContext\}\}/g, worldContext)
        .replace(/\{\{rawBio\}\}/g, combinedBio);

    const finalPrompt = customReq
        ? `${reqLayers.promptPrefix}${renderedTemplate}${reqLayers.promptSuffix}`
        : renderedTemplate;

    let rawResult = "";
    const builtinSys = (s.builtinPresetContent || "").trim();

    if (s.useExtraApi) {
        const sysToUse = s.presetMode === "builtin" ? builtinSys : "";
        rawResult = await callExtraOpenAI(finalPrompt, sysToUse, reqLayers.systemOverride);
    } else {
        if (s.presetMode === "builtin") {
            const sysParts = [];
            if (reqLayers.systemOverride) {
                sysParts.push(reqLayers.systemOverride);
            }
            if (builtinSys) {
                sysParts.push(`【内置文风与描写指导（严格忽略其中与建档任务冲突的标签/变量格式指令）】：\n${builtinSys}`);
            }
            const sysPrompt = sysParts.join("\n\n");
            if (typeof generateRaw === "function") {
                rawResult = await generateRaw(finalPrompt, "", false, false, sysPrompt);
            } else {
                rawResult = await generateQuietPrompt(finalPrompt, false, false);
            }
        } else if (s.presetMode === "current" && typeof generateQuietPrompt === "function") {
            rawResult = await generateQuietPrompt(finalPrompt, false, false);
        } else if (typeof generateRaw === "function") {
            rawResult = await generateRaw(finalPrompt, "", false, false, reqLayers.systemOverride);
        } else {
            throw new Error("未找到酒馆生成接口，请确认 SillyTavern 版本。");
        }
    }

    if (!rawResult || !rawResult.trim()) {
        throw new Error("大模型返回内容为空，请检查当前 API 连接是否正常。");
    }

    const cleanedResult = cleanOutputWithRegex(rawResult);
    return cleanedResult || rawResult.trim();
}

// ==========================================
// 正式写入世界书逻辑
// ==========================================
async function writeToWorldInfo(charName, adaptedContent) {
    const context = getContext();
    if (!context || context.characterId === undefined) {
        throw new Error("请先打开一张角色卡再执行写入操作！");
    }

    const char = context.characters[context.characterId];
    let targetWorldName = char?.data?.extensions?.world;

    if (!targetWorldName || !world_names.includes(targetWorldName)) {
        targetWorldName = `${char.name}_同人扩展世界书`;
        if (!world_names.includes(targetWorldName)) {
            await createNewWorldInfo(targetWorldName, { interactive: false });
        }
        if (!char.data) char.data = {};
        if (!char.data.extensions) char.data.extensions = {};
        char.data.extensions.world = targetWorldName;
        if (typeof context.saveMetadata === "function") {
            await context.saveMetadata();
        }
    }

    const wiData = await loadWorldInfo(targetWorldName);
    if (!wiData || !wiData.entries) {
        throw new Error(`无法加载世界书：${targetWorldName}`);
    }

    let existingEntry = Object.values(wiData.entries).find(
        e => Array.isArray(e.key) && e.key.includes(charName)
    );

    const isConstant = extension_settings[MODULE_NAME].constantWi;

    if (existingEntry) {
        existingEntry.content = adaptedContent;
        existingEntry.constant = isConstant;
        existingEntry.comment = `[同人适配] ${charName}`;
    } else {
        const newEntry = createWorldInfoEntry(targetWorldName, wiData);
        const keys = [charName];
        if (charName.includes("·")) {
            keys.push(...charName.split("·").filter(k => k.length >= 2));
        }
        newEntry.key = [...new Set(keys)];
        newEntry.content = adaptedContent;
        newEntry.comment = `[同人适配] ${charName}`;
        newEntry.constant = isConstant;
        newEntry.selective = true;
        newEntry.order = 100;
        newEntry.position = 0;
    }

    await saveWorldInfo(targetWorldName, wiData, true);
    return targetWorldName;
}

// ==========================================
// 阶段流转控制
// ==========================================
async function onCharacterLocked(charName, workName, baseBio, originalName = "") {
    // 严格阶段控制：先隐藏旧的候选框、网页框与资料对比框，绝不提前露出未提取完整的资料
    $("#aca-candidates-box").hide();
    $("#aca-review-workspace").hide();
    $("#aca-raw-bio-text").val("");
    $("#aca-preview-text").val("");
    setSourceBadge("");

    pendingReviewState = {
        charName,
        workName,
        originalName,
        baseBio,
        tavilyResults: []
    };

    const s = extension_settings[MODULE_NAME];
    const hasTavilyKey = Boolean((s.webSearchKey || "").trim());

    // 分支 A：已启用 Tavily 且已填写密钥
    if (s.enableTavily && hasTavilyKey) {
        const defaultQuery = buildWikiSearchQuery(charName, originalName, workName);
        $("#aca-tavily-query-input").val(defaultQuery);

        try {
            setStatus(`已锁定【${charName}】，正在通过 Tavily 检索二次元百科词条...`, true);
            const webItems = await searchTavilyCandidates(defaultQuery);

            if (webItems && webItems.length > 0) {
                pendingReviewState.tavilyResults = webItems;
                renderWebSourcesSelector(webItems);
                setStatus(`已找到 ${webItems.length} 个百科词条，请勾选并点【提取选中并洗稿】（提取完成后才显示资料框）。`, false);
                return;
            } else {
                pendingReviewState.tavilyResults = [];
                $("#aca-web-sources-list").empty();
                setWebBoxState(
                    "0 条结果",
                    "warn",
                    "未在限定百科站点搜到匹配词条。可修改上方关键词点【重搜】，或前往【全部设置】关闭严格域名限定；若只想用 Bangumi 基础资料，请手动点【仅用 Bangumi 继续】。",
                    false
                );
                $("#aca-web-sources-box").show();
                scrollToAcaElement("#aca-web-sources-box");
                setStatus(`【${charName}】未搜到匹配的百科词条，等待你重搜或选择仅用 Bangumi 继续。`, false);
                showAcaAlert({
                    type: "warn",
                    title: "未搜到匹配的百科词条",
                    message: `Tavily 已正常响应，但没有在百科站点搜到【${charName}】的相关词条。`,
                    hint: "建议：\n1. 缩短或更换上方搜索关键词（如只留中文名或日文原名）后点【重搜】；\n2. 在【全部设置 → Tavily 联网检索】中取消勾选“严格限定只搜二次元百科站点”；\n3. 或者手动点击【仅用 Bangumi 继续】。",
                    primaryText: "我知道了",
                    secondaryText: "去调整设置",
                    onSecondary: () => openSettingsCard("aca-setting-card-tavily")
                });
                return;
            }
        } catch (err) {
            // 关键修复：绝不静默降级直接弹出资料框，把报错弹窗独立展示并把决定权交回玩家
            pendingReviewState.tavilyResults = [];
            $("#aca-web-sources-list").empty();
            setWebBoxState(
                "检索失败",
                "err",
                `Tavily API 搜索报错：${err.message}。请先根据弹窗提示检查网络或密钥，再点【重搜】；如暂时无法联网，也可手动点【仅用 Bangumi 继续】。`,
                true
            );
            $("#aca-web-sources-box").show();
            scrollToAcaElement("#aca-web-sources-box");
            setStatus(`【${charName}】的 Tavily 百科检索失败，已弹窗提醒，资料框暂不显示。`, false);
            showApiErrorModal("Tavily 百科搜索", err, "aca-setting-card-tavily");
            return;
        }
    }

    // 分支 B：未填写 Tavily API 搜索密钥 或 已关闭联网检索 -> 弹窗明确提醒并由玩家确认
    const reasonTitle = !s.enableTavily ? "已关闭 Tavily 联网检索" : "未填写 Tavily 搜索密钥";
    const reasonMsg = !s.enableTavily
        ? `当前已关闭 Tavily 联网检索，本次不会抓取萌娘百科等长篇资料。\n参考资料会变少，仅会显示并使用【${charName}】的 Bangumi 基础资料。`
        : `检测到你尚未填写 Tavily API 搜索密钥（tvly-...），无法联网检索萌娘百科等词条。\n参考资料会变少，本次将仅显示并使用【${charName}】的 Bangumi 基础资料。`;

    setStatus(`已锁定【${charName}】，等待你确认是否仅用 Bangumi 基础资料继续。`, false);
    showAcaAlert({
        type: "warn",
        title: reasonTitle,
        message: reasonMsg,
        hint: "填好免费的 Tavily Key 后可抓回完整的外貌、服装、性格与台词资料，生成质量会明显更好。",
        primaryText: "知道了，仅用 Bangumi 继续",
        secondaryText: "去设置填写密钥",
        onPrimary: () => {
            executeExtractionAndAdaptation([], {
                sourceLabel: "⚠️ 仅 Bangumi 基础资料（未配置/未启用 Tavily API 搜索）",
                sourceIsWarn: true
            });
        },
        onSecondary: () => openSettingsCard("aca-setting-card-tavily")
    });
}

async function executeExtractionAndAdaptation(selectedWebItems, options = {}) {
    const isDirect = Boolean(options.isDirect);
    const extractBtnSel = "#aca-extract-selected-btn";
    try {
        const s = extension_settings[MODULE_NAME];
        const { charName, workName, baseBio } = pendingReviewState;
        const maxChars = Number(s.maxWikiChars) || 12000;
        const apiKey = (s.webSearchKey || "").trim();

        const webBlocks = [];
        const failedTitles = [];
        let totalWikiChars = 0;

        if (selectedWebItems.length > 0) {
            setButtonLoading(extractBtnSel, true, "正在提取...");
            $("#aca-skip-web-btn").prop("disabled", true);
            // 提取过程中保持资料框隐藏，防止玩家误以为未提取完的数据就是全部资料
            $("#aca-review-workspace").hide();

            for (let i = 0; i < selectedWebItems.length; i++) {
                const item = selectedWebItems[i];
                const title = item.title || item.url || `网页 ${i + 1}`;
                setStatus(`正在提取第 ${i + 1}/${selectedWebItems.length} 个百科网页：${title} ...`, true);
                const extracted = await fetchBestFullPageContent(item, apiKey);
                const cleanBody = extracted.text || "";

                if (cleanBody) {
                    const slicedBody = cleanBody.slice(0, maxChars);
                    totalWikiChars += slicedBody.length;
                    const truncNote = cleanBody.length > maxChars
                        ? `，原文共 ${cleanBody.length} 字，已截取前 ${maxChars} 字`
                        : "";
                    webBlocks.push(
                        `【选中来源 ${i + 1}：${title}｜通道：${extracted.sourceLabel}｜${slicedBody.length}字${truncNote}】(${item.url})\n${slicedBody}`
                    );
                } else {
                    failedTitles.push(title);
                }
            }

            // 若勾选的网页全部提取失败，停在网页源框并弹窗提醒，不直接弹出残缺资料框
            if (webBlocks.length === 0) {
                setButtonLoading(extractBtnSel, false);
                $("#aca-skip-web-btn").prop("disabled", false);
                setStatus(`选中的 ${selectedWebItems.length} 个网页正文提取均为空/失败，请重新勾选或查看弹窗。`, false);
                showAcaAlert({
                    type: "error",
                    title: "选中网页正文提取失败",
                    message: `你勾选的 ${selectedWebItems.length} 个网页均未能成功提取正文（可能被站点反爬拦截、网络异常或页面无有效文字）。`,
                    hint: "建议：尝试勾选列表中的其他百科链接（如 moegirl.icu / Fandom / 百度百科）重试；或直接点下方【仍仅用 Bangumi 继续】。",
                    primaryText: "返回重选网页",
                    secondaryText: "仍仅用 Bangumi 继续",
                    onSecondary: () => {
                        executeExtractionAndAdaptation([], {
                            sourceLabel: "⚠️ 仅 Bangumi 基础资料（选中网页提取失败）",
                            sourceIsWarn: true
                        });
                    }
                });
                return;
            }

            if (failedTitles.length > 0) {
                showAcaAlert({
                    type: "warn",
                    title: "部分百科网页提取失败",
                    message: `以下网页未能取回正文，已跳过并先用其余成功的资料继续：\n· ${failedTitles.join("\n· ")}`,
                    hint: "可能是对应站点网络受限或反爬拦截所致。",
                    primaryText: "知道了"
                });
            }
        }

        // 所有资料提取完毕，此刻才隐藏网页选择框并一次性合并展示资料框
        $("#aca-web-sources-box").hide();

        const manualBio = (s.manualBio || "").trim();
        let combinedBio = baseBio;
        if (webBlocks.length > 0) {
            combinedBio += `\n\n【用户选定并净化后的百科正文】：\n${webBlocks.join("\n\n")}`;
        }
        if (manualBio) {
            combinedBio += `\n\n【用户手动补充设定资料】：\n${manualBio}`;
        }

        let sourceBadgeText = options.sourceLabel || "";
        let sourceIsWarn = Boolean(options.sourceIsWarn);
        if (!sourceBadgeText) {
            if (isDirect) {
                sourceBadgeText = manualBio
                    ? `来源：手动直洗 + 手动补充（${manualBio.length}字）`
                    : "来源：手动直洗（未联网检索百科）";
                sourceIsWarn = !manualBio;
            } else if (webBlocks.length > 0) {
                const manualTag = manualBio ? ` + 手动补充` : "";
                sourceBadgeText = `✅ 资料已全部就绪：Bangumi + ${webBlocks.length}/${selectedWebItems.length} 个百科网页${manualTag}（百科正文共 ${totalWikiChars} 字）`;
                sourceIsWarn = failedTitles.length > 0;
            } else {
                sourceBadgeText = "⚠️ 仅 Bangumi 基础资料（未附加百科网页）";
                sourceIsWarn = true;
            }
        }
        setSourceBadge(sourceBadgeText, sourceIsWarn);

        $("#aca-raw-bio-text").val(combinedBio);
        $("#aca-preview-text").val("正在根据上方合并后的完整资料生成洗稿档案，请稍候...");
        $("#aca-review-workspace").show();
        scrollToAcaElement("#aca-review-workspace");

        const apiTag = s.useExtraApi ? "[额外API]" : "[主API]";
        const modeLabel = $("#aca-prompt-slot-select option:selected").text();
        const reqTag = ($("#aca-custom-requirement").val() || "").trim() ? " + 🎯最高优要求" : "";
        setStatus(`正在通过 ${apiTag} 按【${modeLabel}${reqTag}】生成【${charName}】档案...`, true);

        const adaptedText = await runAdaptationLLM(charName, workName, combinedBio);

        $("#aca-preview-text").val(adaptedText);
        setStatus(`生成完成！请核对下方两框内容，确认无误后点绿色【确认无误，写入世界书】。`, false);
    } catch (err) {
        console.error("[AnimeAdapter] 处理失败:", err);
        const s = extension_settings[MODULE_NAME];
        $("#aca-preview-text").val("生成失败，请根据错误弹窗提示检查设置后点击上方【重洗】。");
        setStatus(`本次洗稿未完成，请查看错误弹窗提示。`, false);
        showApiErrorModal(
            s.useExtraApi ? "额外 API 洗稿" : "主 API 洗稿",
            err,
            s.useExtraApi ? "aca-setting-card-api" : ""
        );
    } finally {
        setButtonLoading(extractBtnSel, false);
        $("#aca-skip-web-btn").prop("disabled", false);
    }
}

function renderCandidates(items) {
    const listEl = $("#aca-candidates-list");
    listEl.empty();

    items.forEach(item => {
        const avatarUrl = item.images?.grid || item.images?.small || "";
        const summary = (item.summary || "暂无简介").replace(/\s+/g, " ");
        const card = $(`
            <div class="aca-candidate-item">
                <img class="aca-candidate-avatar" src="${avatarUrl}" onerror="this.style.display='none'" />
                <div class="aca-candidate-info">
                    <div class="aca-candidate-name">${item.name}</div>
                    <div class="aca-candidate-sub">${summary}</div>
                </div>
            </div>
        `);

        card.on("click", async () => {
            setStatus(`正在拉取【${item.name}】Bangumi 基础档案...`, true);
            const detail = await fetchCharacterDetail(item.id);
            if (detail) {
                await onCharacterLocked(detail.charName, detail.workName, detail.rawBio, detail.originalName);
            } else {
                await onCharacterLocked(item.name, "未知作品", item.summary || "", item.name);
            }
        });

        listEl.append(card);
    });

    $("#aca-candidates-badge").text(`找到 ${items.length} 位 · 点选`);
    $("#aca-candidates-box").show();
    scrollToAcaElement("#aca-candidates-box");
}

jQuery(async () => {
    loadSettings();
    const s = extension_settings[MODULE_NAME];

    const settingsHtml = await renderExtensionTemplateAsync(EXTENSION_FOLDER, "index");
    const $tpl = $(settingsHtml);
    $("#extensions_settings2").append($tpl.filter("#anime-char-importer-settings"));
    $("body").append($tpl.filter("#aca-modal-overlay"));

    // 注入魔棒菜单入口（若菜单延迟渲染则短时重试）
    if (!injectMagicWandEntry()) {
        let wandRetries = 0;
        const wandTimer = setInterval(() => {
            wandRetries++;
            if (injectMagicWandEntry() || wandRetries >= 15) {
                clearInterval(wandTimer);
            }
        }, 600);
    }

    // 挂载独立报错/警告小弹窗至 body
    $("body").append($tpl.filter("#aca-alert-overlay"));

    // 独立报错/警告弹窗事件
    $("#aca-alert-close-x").on("click", closeAcaAlert);
    $("#aca-alert-overlay").on("click", function (e) {
        if (e.target === this) closeAcaAlert();
    });
    $("#aca-alert-primary-btn").on("click", () => {
        const fn = acaAlertCallbacks.primary;
        closeAcaAlert();
        if (fn) fn();
    });
    $("#aca-alert-secondary-btn").on("click", () => {
        const fn = acaAlertCallbacks.secondary;
        closeAcaAlert();
        if (fn) fn();
    });

    // 原生 <dialog> cancel 事件（按 ESC 或部分手机返回键时安全关闭，不留残影）
    const modalDialogEl = document.getElementById("aca-modal-overlay");
    const alertDialogEl = document.getElementById("aca-alert-overlay");
    if (alertDialogEl) {
        alertDialogEl.addEventListener("cancel", (e) => {
            e.preventDefault();
            closeAcaAlert();
        });
    }
    if (modalDialogEl) {
        modalDialogEl.addEventListener("cancel", (e) => {
            e.preventDefault();
            closeAcaModal();
        });
    }

    // 监听手机可视视口变化（地址栏伸缩、虚拟键盘弹起/收起、横竖屏旋转）
    syncAcaViewportMetrics();
    window.addEventListener("resize", syncAcaViewportMetrics);
    window.addEventListener("orientationchange", syncAcaViewportMetrics);
    if (window.visualViewport) {
        window.visualViewport.addEventListener("resize", syncAcaViewportMetrics);
        window.visualViewport.addEventListener("scroll", syncAcaViewportMetrics);
    }

    // 初始化顶部栏拖动 & 双击回中
    initAcaModalDrag();

    // 弹窗开关、Tab 切换、主题切换
    $("#aca-open-modal-from-drawer-btn").on("click", openAcaModal);
    $("#aca-modal-close-btn").on("click", closeAcaModal);
    $("#aca-modal-overlay").on("click", function (e) {
        if (e.target === this) closeAcaModal();
    });
    $(document).on("keydown.acaModal", function (e) {
        if (e.key === "Escape") {
            if (isDialogOpen(alertDialogEl)) {
                e.preventDefault();
                closeAcaAlert();
            } else if (isDialogOpen(modalDialogEl)) {
                e.preventDefault();
                closeAcaModal();
            }
        }
    });

    $(".aca-nav-pill").on("click", function () {
        const targetTab = $(this).attr("data-tab");
        $(".aca-nav-pill").removeClass("active");
        $(this).addClass("active");
        $(".aca-tab-pane").removeClass("active");
        $(`#aca-tab-${targetTab}`).addClass("active");
        if (targetTab === "settings") {
            refreshSettingsSummaries();
        }
    });

    const toggleThemeHandler = () => {
        s.uiTheme = s.uiTheme === "night" ? "day" : "night";
        applyModalTheme(s.uiTheme);
        saveSettingsDebounced(); refreshSettingsSummaries();
    };
    $("#aca-theme-toggle-btn").on("click", toggleThemeHandler);
    $("#aca-setting-theme-row").on("click", toggleThemeHandler);

    applyModalTheme(s.uiTheme);

    renderPromptSlotDropdown();
    $("#aca-custom-prompt").val(s.customPrompt);

    $("#aca-constant-wi").prop("checked", s.constantWi);
    $("#aca-inject-intro").prop("checked", s.injectIntro);

    $("#aca-enable-tavily").prop("checked", s.enableTavily);
    $("#aca-tavily-fields").toggle(s.enableTavily);
    $("#aca-strict-wiki-domains").prop("checked", s.strictWikiDomains);
    $("#aca-web-search-key").val(s.webSearchKey);
    $("#aca-max-wiki-chars").val(s.maxWikiChars);

    $("#aca-manual-bio").val(s.manualBio);
    $("#aca-custom-requirement").val(s.customRequirement);

    $("#aca-preset-mode").val(s.presetMode);
    $("#aca-builtin-preset-box").toggle(s.presetMode === "builtin");
    $("#aca-loaded-preset-name").text(s.builtinPresetName);
    $("#aca-builtin-preset-content").val(s.builtinPresetContent);

    $("#aca-use-extra-api").prop("checked", s.useExtraApi);
    $("#aca-extra-api-fields").toggle(s.useExtraApi);
    $("#aca-api-url").val(s.apiUrl);
    $("#aca-api-key").val(s.apiKey);
    $("#aca-api-model").val(s.apiModel);
    $("#aca-api-temp").val(s.apiTemp);
    $("#aca-api-tokens").val(s.apiTokens);

    $("#aca-enable-regex").prop("checked", s.enableRegex);
    $("#aca-custom-regex").val(s.customRegex);

    // 洗稿模式与提示词存档栏位事件
    $("#aca-prompt-slot-select").on("change", function () {
        const chosenId = $(this).val();
        selectPromptSlot(chosenId);
        setStatus(`已切换洗稿模式：${$(this).find("option:selected").text()}`);
    });

    $("#aca-custom-prompt").on("input", function () {
        s.customPrompt = $(this).val();
        saveSettingsDebounced(); refreshSettingsSummaries();
    });

    $("#aca-save-new-slot-btn").on("click", function () {
        const slotName = $("#aca-new-slot-name").val().trim();
        const promptContent = $("#aca-custom-prompt").val().trim();
        if (!slotName) {
            showAcaAlert({
                type: "warn",
                title: "缺少存档名称",
                message: "请先在输入框填写新存档名称，再点击【另存新存档】。"
            });
            return;
        }
        if (!promptContent) {
            showAcaAlert({
                type: "warn",
                title: "提示词为空",
                message: "提示词文本框为空，无法保存为自定义存档。"
            });
            return;
        }
        const newId = "custom_slot_" + Date.now();
        s.savedPromptSlots.push({
            id: newId,
            name: slotName,
            prompt: promptContent
        });
        s.activePromptSlotId = newId;
        $("#aca-new-slot-name").val("");
        renderPromptSlotDropdown();
        saveSettingsDebounced(); refreshSettingsSummaries();
        setStatus(`✅ 已将当前提示词保存为自定义存档：【${slotName}】！`);
    });

    $("#aca-update-slot-btn").on("click", function () {
        const slotId = s.activePromptSlotId;
        const found = s.savedPromptSlots.find(item => item.id === slotId);
        if (!found) return;
        found.prompt = $("#aca-custom-prompt").val();
        saveSettingsDebounced(); refreshSettingsSummaries();
        setStatus(`✅ 已将最新修改覆盖保存到存档：【${found.name}】！`);
    });

    $("#aca-delete-slot-btn").on("click", function () {
        const slotId = s.activePromptSlotId;
        const idx = s.savedPromptSlots.findIndex(item => item.id === slotId);
        if (idx === -1) return;
        const removedName = s.savedPromptSlots[idx].name;
        s.savedPromptSlots.splice(idx, 1);
        selectPromptSlot("mode_classic_adapt");
        renderPromptSlotDropdown();
        saveSettingsDebounced(); refreshSettingsSummaries();
        setStatus(`🗑️ 已删除自定义存档：【${removedName}】，并切回默认模式。`);
    });

    $("#aca-reset-prompt-btn").on("click", function () {
        const slotId = s.activePromptSlotId;
        if (BUILTIN_MODES[slotId]) {
            s.customPrompt = BUILTIN_MODES[slotId].prompt;
            $("#aca-custom-prompt").val(s.customPrompt);
            saveSettingsDebounced(); refreshSettingsSummaries();
            setStatus(`已恢复【${BUILTIN_MODES[slotId].label}】的默认提示词。`);
        }
    });

    // 阶段 B & C 交互事件
    $("#aca-tavily-requery-btn").on("click", async () => {
        const customQuery = $("#aca-tavily-query-input").val().trim();
        if (!customQuery) {
            showAcaAlert({
                type: "warn",
                title: "缺少检索关键词",
                message: "请先在重搜框中输入网页检索关键词（如角色中文名或日文原名）。"
            });
            return;
        }
        if (!(s.webSearchKey || "").trim()) {
            showAcaAlert({
                type: "warn",
                title: "未填写 Tavily 搜索密钥",
                message: "尚未填写 Tavily API Key，无法执行重搜。",
                primaryText: "去设置填写密钥",
                secondaryText: "我知道了",
                onPrimary: () => openSettingsCard("aca-setting-card-tavily")
            });
            return;
        }
        setButtonLoading("#aca-tavily-requery-btn", true, "重搜中");
        try {
            setStatus(`正在重新检索百科网页：${customQuery} ...`, true);
            const webItems = await searchTavilyCandidates(customQuery);
            pendingReviewState.tavilyResults = webItems || [];
            if (webItems && webItems.length > 0) {
                renderWebSourcesSelector(webItems);
                setStatus(`重搜完成，找到 ${webItems.length} 个百科词条，请勾选后点击【提取选中并洗稿】。`, false);
            } else {
                $("#aca-web-sources-list").empty();
                setWebBoxState(
                    "0 条结果",
                    "warn",
                    "未搜到匹配词条，请换个更简短的关键词再点【重搜】，或点【仅用 Bangumi 继续】。",
                    false
                );
                setStatus(`重搜未找到匹配词条。`, false);
                showAcaAlert({
                    type: "warn",
                    title: "未搜到匹配的百科词条",
                    message: `使用关键词「${customQuery}」未在限定百科站搜到结果。`,
                    hint: "建议简化关键词（如去掉作品名或只留原名），或在【全部设置 → Tavily 联网检索】关闭严格域名限定。"
                });
            }
        } catch (err) {
            setWebBoxState(
                "重搜失败",
                "err",
                `重搜报错：${err.message}。请检查网络或密钥后重试。`,
                true
            );
            setStatus(`重搜失败，请查看错误弹窗提示。`, false);
            showApiErrorModal("Tavily 百科重搜", err, "aca-setting-card-tavily");
        } finally {
            setButtonLoading("#aca-tavily-requery-btn", false);
        }
    });

    $("#aca-extract-selected-btn").on("click", async () => {
        const selectedItems = [];
        $(".aca-web-source-cb:checked").each(function () {
            const idx = parseInt($(this).attr("data-idx"), 10);
            if (!isNaN(idx) && pendingReviewState.tavilyResults[idx]) {
                selectedItems.push(pendingReviewState.tavilyResults[idx]);
            }
        });

        if (selectedItems.length === 0) {
            showAcaAlert({
                type: "warn",
                title: "尚未勾选百科网页",
                message: "请至少勾选 1 个百科网页来源，再点击【提取选中并洗稿】。",
                hint: "如果不需要百科网页，可点击旁边的【仅用 Bangumi 继续】。"
            });
            return;
        }

        await executeExtractionAndAdaptation(selectedItems);
    });

    $("#aca-skip-web-btn").on("click", async () => {
        await executeExtractionAndAdaptation([], {
            sourceLabel: "⚠️ 仅 Bangumi 基础资料（玩家手动跳过百科网页）",
            sourceIsWarn: true
        });
    });

    $("#aca-rerun-adapt-btn").on("click", async () => {
        const editedRawBio = $("#aca-raw-bio-text").val().trim();
        if (!editedRawBio) {
            showAcaAlert({
                type: "warn",
                title: "原始资料为空",
                message: "原始参考资料框为空，无法重新洗稿。"
            });
            return;
        }
        const charName = pendingReviewState.charName || $("#aca-search-input").val().trim().split(/\s+/)[0] || "目标角色";
        const workName = pendingReviewState.workName || "动漫作品";

        setButtonLoading("#aca-rerun-adapt-btn", true, "重洗中");
        try {
            $("#aca-preview-text").val("正在按当前选中的洗稿模式重新生成，请稍候...");
            const reqTag = ($("#aca-custom-requirement").val() || "").trim() ? "（已附加🎯最高优要求）" : "";
            setStatus(`正在基于框 1 资料重新洗稿【${charName}】${reqTag}...`, true);
            const adaptedText = await runAdaptationLLM(charName, workName, editedRawBio);
            $("#aca-preview-text").val(adaptedText);
            setStatus(`重新洗稿完成！确认无误后点击【确认无误，写入世界书】。`, false);
        } catch (err) {
            $("#aca-preview-text").val("重新洗稿失败，请查看弹窗提示。");
            setStatus(`重新洗稿失败，请查看错误弹窗提示。`, false);
            showApiErrorModal(
                s.useExtraApi ? "额外 API 重新洗稿" : "主 API 重新洗稿",
                err,
                s.useExtraApi ? "aca-setting-card-api" : ""
            );
        } finally {
            setButtonLoading("#aca-rerun-adapt-btn", false);
        }
    });

    $("#aca-confirm-write-btn").on("click", async () => {
        const finalContent = $("#aca-preview-text").val().trim();
        if (!finalContent) {
            showAcaAlert({
                type: "warn",
                title: "没有可写入的内容",
                message: "洗稿结果框为空，无法写入世界书。"
            });
            return;
        }

        let charName = pendingReviewState.charName;
        const xmlTagMatch = finalContent.match(/^<([^\/\s>]+)>/);
        if (xmlTagMatch && xmlTagMatch[1]) {
            charName = xmlTagMatch[1].trim();
        }
        if (!charName) {
            charName = $("#aca-search-input").val().trim().split(/\s+/)[0] || "同人角色";
        }

        try {
            setStatus(`正在将【${charName}】写入世界书...`, true);
            const worldName = await writeToWorldInfo(charName, finalContent);
            setStatus(`✅ 已确认并成功写入世界书《${worldName}》！`);

            if (s.injectIntro) {
                const textarea = $("#send_textarea");
                if (textarea.length && !textarea.val().trim()) {
                    textarea.val(`*就在这时，周围的空气微微一动，${charName}出现在了视野之中。*`);
                    textarea.trigger("input");
                }
            }
        } catch (err) {
            console.error("[AnimeAdapter] 写入世界书失败:", err);
            setStatus(`写入世界书失败，请查看错误弹窗提示。`, false);
            showAcaAlert({
                type: "error",
                title: "写入世界书失败",
                message: `错误详情：${err.message}`,
                hint: "请确保当前已打开一张角色卡（并非主页），再重试写入。"
            });
        }
    });

    $("#aca-discard-review-btn").on("click", () => {
        $("#aca-review-workspace").hide();
        $("#aca-web-sources-box").hide();
        $("#aca-candidates-box").hide();
        $("#aca-raw-bio-text").val("");
        $("#aca-preview-text").val("");
        setSourceBadge("");
        setStatus("已放弃本次生成，未写入世界书。", false);
    });

    // 基础与高级设置事件绑定
    $("#aca-constant-wi").on("change", function () {
        s.constantWi = $(this).is(":checked");
        saveSettingsDebounced(); refreshSettingsSummaries();
    });
    $("#aca-inject-intro").on("change", function () {
        s.injectIntro = $(this).is(":checked");
        saveSettingsDebounced(); refreshSettingsSummaries();
    });

    $("#aca-enable-tavily").on("change", function () {
        s.enableTavily = $(this).is(":checked");
        $("#aca-tavily-fields").toggle(s.enableTavily);
        saveSettingsDebounced(); refreshSettingsSummaries();
    });
    $("#aca-strict-wiki-domains").on("change", function () {
        s.strictWikiDomains = $(this).is(":checked");
        saveSettingsDebounced(); refreshSettingsSummaries();
    });
    $("#aca-web-search-key").on("input", function () {
        s.webSearchKey = $(this).val();
        saveSettingsDebounced(); refreshSettingsSummaries();
    });
    $("#aca-max-wiki-chars").on("input", function () {
        s.maxWikiChars = parseInt($(this).val(), 10) || 12000;
        saveSettingsDebounced(); refreshSettingsSummaries();
    });

    $("#aca-manual-bio").on("input", function () {
        s.manualBio = $(this).val();
        saveSettingsDebounced(); refreshSettingsSummaries();
    });
    $("#aca-clear-manual-bio-btn").on("click", function () {
        s.manualBio = "";
        $("#aca-manual-bio").val("");
        saveSettingsDebounced(); refreshSettingsSummaries();
        setStatus("已清空全局手动补充资料。");
    });

    $("#aca-custom-requirement").on("input", function () {
        s.customRequirement = $(this).val();
        saveSettingsDebounced(); refreshSettingsSummaries();
    });
    $("#aca-clear-custom-req-btn").on("click", function () {
        s.customRequirement = "";
        $("#aca-custom-requirement").val("");
        saveSettingsDebounced(); refreshSettingsSummaries();
        setStatus("已清空洗稿前额外要求。");
    });

    $("#aca-preset-mode").on("change", function () {
        s.presetMode = $(this).val();
        $("#aca-builtin-preset-box").toggle(s.presetMode === "builtin");
        saveSettingsDebounced(); refreshSettingsSummaries();
    });

    $("#aca-import-preset-btn").on("click", () => {
        $("#aca-preset-file-input").click();
    });

    $("#aca-preset-file-input").on("change", function (e) {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = function (evt) {
            try {
                const jsonObj = JSON.parse(evt.target.result);
                const parsed = parseSillyTavernPresetJson(jsonObj, file.name);
                s.builtinPresetName = parsed.name;
                s.builtinPresetContent = parsed.content;
                if (parsed.temperature !== null) {
                    s.apiTemp = parsed.temperature;
                    $("#aca-api-temp").val(parsed.temperature);
                }
                $("#aca-loaded-preset-name").text(s.builtinPresetName);
                $("#aca-builtin-preset-content").val(s.builtinPresetContent);
                saveSettingsDebounced(); refreshSettingsSummaries();
                setStatus(`✅ 已导入预设【${s.builtinPresetName}】并固化到插件内部（共 ${s.builtinPresetContent.length} 字）。`);
            } catch (err) {
                setStatus(`预设文件解析失败，请查看错误弹窗。`, false);
                showAcaAlert({
                    type: "error",
                    title: "预设 JSON 解析失败",
                    message: "未能从所选文件中解析出有效的预设内容。",
                    hint: "请确认选择的是 SillyTavern 导出的完整预设 .json 文件。"
                });
            }
            $("#aca-preset-file-input").val("");
        };
        reader.readAsText(file, "UTF-8");
    });

    $("#aca-clone-current-preset-btn").on("click", () => {
        extractCurrentMainPresetToBuiltin();
    });

    $("#aca-clear-builtin-preset-btn").on("click", () => {
        s.builtinPresetName = "未导入（使用默认精简规则）";
        s.builtinPresetContent = "";
        $("#aca-loaded-preset-name").text(s.builtinPresetName);
        $("#aca-builtin-preset-content").val("");
        saveSettingsDebounced(); refreshSettingsSummaries();
        setStatus("已清空内置预设内容。");
    });

    $("#aca-builtin-preset-content").on("input", function () {
        s.builtinPresetContent = $(this).val();
        saveSettingsDebounced(); refreshSettingsSummaries();
    });

    $("#aca-use-extra-api").on("change", function () {
        s.useExtraApi = $(this).is(":checked");
        $("#aca-extra-api-fields").toggle(s.useExtraApi);
        saveSettingsDebounced(); refreshSettingsSummaries();
    });
    $("#aca-api-url").on("input", function () { s.apiUrl = $(this).val(); saveSettingsDebounced(); refreshSettingsSummaries(); });
    $("#aca-api-key").on("input", function () { s.apiKey = $(this).val(); saveSettingsDebounced(); refreshSettingsSummaries(); });
    $("#aca-api-model").on("input", function () { s.apiModel = $(this).val(); saveSettingsDebounced(); refreshSettingsSummaries(); });
    $("#aca-api-temp").on("input", function () { s.apiTemp = parseFloat($(this).val()) || 0.7; saveSettingsDebounced(); refreshSettingsSummaries(); });
    $("#aca-api-tokens").on("input", function () { s.apiTokens = parseInt($(this).val(), 10) || 3000; saveSettingsDebounced(); refreshSettingsSummaries(); });

    $("#aca-fetch-models-btn").on("click", async () => {
        const baseUrl = (s.apiUrl || "").trim().replace(/\/+$/, "");
        const apiKey = (s.apiKey || "").trim();
        if (!baseUrl) {
            showAcaAlert({
                type: "warn",
                title: "缺少 API 地址",
                message: "请先填写额外 API 的端点地址（Base URL，如 https://xxx/v1）。"
            });
            return;
        }
        try {
            setStatus("正在从额外 API 拉取模型列表...", true);
            const modelsUrl = baseUrl.endsWith("/models") ? baseUrl : `${baseUrl}/models`;
            const headers = {};
            if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;

            const res = await fetch(modelsUrl, { headers });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            const models = (data.data || []).map(m => m.id).filter(Boolean).sort();

            if (models.length === 0) {
                setStatus("接口未返回模型列表，请手动输入模型名。", false);
                showAcaAlert({
                    type: "warn",
                    title: "未获取到模型列表",
                    message: "接口已响应，但返回的数据中没有可用模型列表。",
                    hint: "请直接在【模型名称】输入框手动填写模型名（如 gemini-2.5-flash 或 deepseek-chat）。"
                });
                return;
            }

            const modelSelect = $("#aca-api-model-select");
            modelSelect.empty();
            models.forEach(m => modelSelect.append($("<option></option>").val(m).text(m)));
            modelSelect.show();

            if (!s.apiModel && models[0]) {
                s.apiModel = models[0];
                $("#aca-api-model").val(models[0]);
                saveSettingsDebounced(); refreshSettingsSummaries();
            }
            setStatus(`✅ 成功拉取 ${models.length} 个模型，可在下拉框中选择。`);
        } catch (err) {
            setStatus(`拉取模型失败，请查看错误弹窗提示。`, false);
            showApiErrorModal("拉取额外 API 模型列表", err, "aca-setting-card-api");
        }
    });

    $("#aca-api-model-select").on("change", function () {
        const chosen = $(this).val();
        if (chosen) {
            s.apiModel = chosen;
            $("#aca-api-model").val(chosen);
            saveSettingsDebounced(); refreshSettingsSummaries();
        }
    });

    $("#aca-enable-regex").on("change", function () {
        s.enableRegex = $(this).is(":checked");
        saveSettingsDebounced(); refreshSettingsSummaries();
    });
    $("#aca-custom-regex").on("input", function () {
        s.customRegex = $(this).val();
        saveSettingsDebounced(); refreshSettingsSummaries();
    });
    $("#aca-reset-regex-btn").on("click", function () {
        s.customRegex = DEFAULT_REGEX_RULES;
        $("#aca-custom-regex").val(DEFAULT_REGEX_RULES);
        saveSettingsDebounced(); refreshSettingsSummaries();
        setStatus("已恢复默认清洗正则规则。");
    });

    // 按钮 1：Bangumi 第一级锚定 -> 列出候选或进入 Tavily 百科网页源选择
    $("#aca-search-btn").on("click", async () => {
        const query = $("#aca-search-input").val().trim();
        if (!query) {
            showAcaAlert({
                type: "warn",
                title: "请输入角色名",
                message: "请先输入动漫角色名称（例如：中野梓 轻音、碧翠丝 re0 或 莉赛特·卡拉）。"
            });
            return;
        }

        // 开始新一轮搜索时隐藏旧结果与旧资料框，防止误读
        $("#aca-candidates-box").hide();
        $("#aca-web-sources-box").hide();
        $("#aca-review-workspace").hide();
        setSourceBadge("");
        setButtonLoading("#aca-search-btn", true, "正在检索 Bangumi...");

        try {
            setStatus(`正在 Bangumi 数据库定位角色：${query} ...`, true);
            const results = await searchBangumiCharacters(query);

            if (!results || results.length === 0) {
                const parts = query.split(/\s+/);
                setStatus(`Bangumi 未找到【${parts[0]}】条目，转为直接通过百科搜索...`, true);
                await onCharacterLocked(parts[0], parts.slice(1).join(" ") || "动漫作品", `用户检索角色：${query}`, parts[0]);
                return;
            }

            if (results.length === 1) {
                setStatus(`已精确匹配【${results[0].name}】，正在拉取 Bangumi 档案...`, true);
                const detail = await fetchCharacterDetail(results[0].id);
                if (detail) {
                    await onCharacterLocked(detail.charName, detail.workName, detail.rawBio, detail.originalName);
                } else {
                    await onCharacterLocked(results[0].name, "动漫作品", results[0].summary || "", results[0].name);
                }
            } else {
                setStatus(`找到 ${results.length} 个同名/相似角色，已在下方弹出列表，请点击锁定。`, false);
                renderCandidates(results);
            }
        } catch (err) {
            setStatus(`Bangumi 检索失败，请查看错误弹窗提示。`, false);
            showApiErrorModal("Bangumi 角色检索", err);
        } finally {
            setButtonLoading("#aca-search-btn", false);
        }
    });

    // 按钮 2：随机抽卡
    $("#aca-random-btn").on("click", async () => {
        $("#aca-candidates-box").hide();
        $("#aca-web-sources-box").hide();
        $("#aca-review-workspace").hide();
        setSourceBadge("");
        const pick = RANDOM_POOL[Math.floor(Math.random() * RANDOM_POOL.length)];
        $("#aca-search-input").val(`${pick.name} ${pick.work}`);
        setButtonLoading("#aca-random-btn", true, "抽卡中...");
        try {
            await onCharacterLocked(
                pick.name,
                pick.work,
                `角色名：${pick.name}，出自作品：《${pick.work}》。`,
                pick.name
            );
        } finally {
            setButtonLoading("#aca-random-btn", false);
        }
    });

    // 按钮 3：直接洗稿（玩家主动跳过检索）
    $("#aca-direct-btn").on("click", async () => {
        const query = $("#aca-search-input").val().trim();
        if (!query) {
            showAcaAlert({
                type: "warn",
                title: "请输入角色名",
                message: "直接洗稿前请先输入角色名（建议格式：角色名 作品名）。"
            });
            return;
        }
        $("#aca-candidates-box").hide();
        $("#aca-web-sources-box").hide();
        const parts = query.split(/\s+/);
        const charName = parts[0];
        const workName = parts.slice(1).join(" ") || "已知动漫作品";

        pendingReviewState = {
            charName,
            workName,
            originalName: charName,
            baseBio: `用户指定角色：【${charName}】（作品参考：${workName}）。`,
            tavilyResults: []
        };
        setButtonLoading("#aca-direct-btn", true, "直洗中...");
        try {
            await executeExtractionAndAdaptation([], { isDirect: true });
        } finally {
            setButtonLoading("#aca-direct-btn", false);
        }
    });
});
