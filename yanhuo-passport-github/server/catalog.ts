import type {
  AccessorySpec,
  CaptureStep,
  ChallengeItemSpec,
  FunctionTestSpec,
  ModelSpec,
} from '../shared/types';

export const MODELS: ModelSpec[] = [
  {
    id: 'iphone-13',
    name: 'iPhone 13',
    generation: '13',
    year: 2021,
    storages: [
      { label: '128GB', basePrice: 2099 },
      { label: '256GB', basePrice: 2499 },
      { label: '512GB', basePrice: 2899 },
    ],
    colors: ['午夜色', '星光色', '蓝色', '粉色', '绿色', '红色'],
  },
  {
    id: 'iphone-13-pro',
    name: 'iPhone 13 Pro',
    generation: '13 Pro',
    year: 2021,
    storages: [
      { label: '128GB', basePrice: 2699 },
      { label: '256GB', basePrice: 3199 },
      { label: '512GB', basePrice: 3699 },
    ],
    colors: ['远峰蓝', '石墨色', '金色', '银色', '苍岭绿'],
  },
  {
    id: 'iphone-14',
    name: 'iPhone 14',
    generation: '14',
    year: 2022,
    storages: [
      { label: '128GB', basePrice: 2399 },
      { label: '256GB', basePrice: 2799 },
      { label: '512GB', basePrice: 3299 },
    ],
    colors: ['午夜色', '星光色', '蓝色', '紫色', '红色', '黄色'],
  },
  {
    id: 'iphone-14-pro',
    name: 'iPhone 14 Pro',
    generation: '14 Pro',
    year: 2022,
    storages: [
      { label: '128GB', basePrice: 3299 },
      { label: '256GB', basePrice: 3799 },
      { label: '512GB', basePrice: 4299 },
    ],
    colors: ['深空黑', '银色', '金色', '暗紫色'],
  },
  {
    id: 'iphone-15',
    name: 'iPhone 15',
    generation: '15',
    year: 2023,
    storages: [
      { label: '128GB', basePrice: 3099 },
      { label: '256GB', basePrice: 3499 },
      { label: '512GB', basePrice: 4099 },
    ],
    colors: ['粉色', '黄色', '绿色', '蓝色', '黑色'],
  },
  {
    id: 'iphone-15-pro',
    name: 'iPhone 15 Pro',
    generation: '15 Pro',
    year: 2023,
    storages: [
      { label: '128GB', basePrice: 4099 },
      { label: '256GB', basePrice: 4599 },
      { label: '512GB', basePrice: 5199 },
    ],
    colors: ['黑色钛金属', '白色钛金属', '蓝色钛金属', '原色钛金属'],
  },
  {
    id: 'redmi-k70',
    name: 'Redmi K70',
    generation: 'K70',
    year: 2023,
    storages: [
      { label: '12GB+256GB', basePrice: 1199 },
      { label: '16GB+256GB', basePrice: 1299 },
      { label: '16GB+512GB', basePrice: 1499 },
      { label: '16GB+1TB', basePrice: 1699 },
    ],
    colors: ['墨羽', '晴雪', '竹月蓝', '浅茄紫'],
  },
  {
    id: 'xiaomi-14',
    name: 'Xiaomi 14',
    generation: '14',
    year: 2023,
    storages: [
      { label: '8GB+256GB', basePrice: 2099 },
      { label: '12GB+256GB', basePrice: 2299 },
      { label: '16GB+512GB', basePrice: 2599 },
      { label: '16GB+1TB', basePrice: 2899 },
    ],
    colors: ['黑色', '白色', '岩石青', '雪山粉'],
  },
];

export const CAPTURE_STEPS: CaptureStep[] = [
  {
    key: 'front',
    order: 1,
    label: '正面屏幕',
    shortLabel: '屏幕',
    instruction:
      '取下手机壳，屏幕亮度调至最高，打开纯白或浅色页面。镜头正对屏幕，缓慢左右倾斜，让划痕在反光中显现。',
    tip: '不要正对顶灯。侧一点角度，细划痕和亮点更容易被看见。',
    durationSec: 5,
  },
  {
    key: 'back',
    order: 2,
    label: '背面与镜头',
    shortLabel: '背面',
    instruction: '在侧光下缓慢转动手机，依次展示后盖、摄像头镜片和摄像头边缘。',
    tip: '镜头模组停留 2 秒，让镜片反光扫过，方便检查划痕与进灰。',
    durationSec: 5,
  },
  {
    key: 'left',
    order: 3,
    label: '左侧边框',
    shortLabel: '左侧',
    instruction: '近距离拍摄左侧边框、音量键或静音键（如有），保持稳定并缓慢转动。',
    tip: '边框磕碰常见于四角，记得把上下两个角也带进画面。',
    durationSec: 5,
  },
  {
    key: 'right',
    order: 4,
    label: '右侧边框',
    shortLabel: '右侧',
    instruction: '拍摄电源键、右侧边框与 SIM 卡槽（如有）；音量键在右侧的机型也请带到，缓慢转动手机。',
    tip: '卡槽开口处容易掉漆，请停留一下。',
    durationSec: 5,
  },
  {
    key: 'bottom',
    order: 5,
    label: '底部接口',
    shortLabel: '底部',
    instruction: '拍摄充电口、扬声器孔、麦克风孔与底部螺丝（如有），保持稳定。',
    tip: '充电口内侧的使用痕迹也值得记录；不要用强光直射。',
    durationSec: 5,
  },
  {
    key: 'serial',
    order: 6,
    label: '序列号 / IMEI',
    shortLabel: '序列号',
    instruction:
      '打开设置中的「关于本机」（iPhone）或「我的设备 → 全部参数与信息」（小米 / Redmi），找到序列号与 IMEI，停留至少 2 秒。也可以补充展示 SIM 卡托或包装盒上的号码。',
    tip: '请确保字符清晰可读。如果反光或失焦，请重拍。',
    durationSec: 5,
  },
  {
    key: 'accessories',
    order: 7,
    label: '配件全家福',
    shortLabel: '配件',
    instruction:
      '将包装盒、充电线、充电头、卡针、手机壳、购买凭证等逐件放入画面，每件停留约 1 秒。',
    tip: '没有的配件不用摆入，但请在下一步的配件清单中勾选实际情况。',
    durationSec: 5,
  },
];

export const FUNCTION_TESTS: FunctionTestSpec[] = [
  { key: 'screen', label: '屏幕与触控', hint: '显示纯色画面，拖动图标检查断触、亮点和烧屏。' },
  { key: 'cameras', label: '前后摄像头', hint: '切换镜头各拍一张，检查对焦、黑斑与进灰。' },
  { key: 'speakers', label: '扬声器与听筒', hint: '播放一段音乐并通话，检查破音和音量。' },
  { key: 'mic', label: '麦克风', hint: '录制一段语音并回放。' },
  { key: 'charging', label: '充电', hint: '插入充电线，确认正在充电。' },
  { key: 'wireless', label: 'Wi-Fi / 蓝牙', hint: '连接 Wi-Fi 与蓝牙设备。' },
  { key: 'biometrics', label: '面容 / 指纹', hint: '录入或解锁一次。' },
];

export const ACCESSORIES: AccessorySpec[] = [
  { key: 'box', label: '原装包装盒', weight: 25 },
  { key: 'cable', label: '充电线', weight: 15 },
  { key: 'charger', label: '充电头', weight: 20 },
  { key: 'pin', label: '卡针', weight: 10 },
  { key: 'case', label: '手机壳', weight: 10 },
  { key: 'receipt', label: '购买凭证 / 发票', weight: 20 },
];

export const CHALLENGE_ITEMS: ChallengeItemSpec[] = [
  {
    key: 'serial',
    label: '序列号 / IMEI',
    description: '展示设置页或卡托上的序列号，并与报告比对。',
    stepKeys: ['serial'],
  },
  {
    key: 'screen',
    label: '屏幕与划痕',
    description: '按报告中的角度展示屏幕，重点看报告标出的瑕疵。',
    stepKeys: ['front'],
  },
  {
    key: 'edges',
    label: '边框与背面',
    description: '转动手机展示四边与后盖，确认磕碰和掉漆。',
    stepKeys: ['left', 'right', 'back'],
  },
  {
    key: 'lens',
    label: '摄像头镜片',
    description: '在侧光下展示镜头模组，检查划痕和进灰。',
    stepKeys: ['back'],
  },
  {
    key: 'accessories',
    label: '配件清单',
    description: '逐件展示报告列出的配件。',
    stepKeys: ['accessories'],
  },
];

export const PRICE_DISCLAIMER =
  '价格区间仅供参考，不构成要约、鉴定意见或投资建议。成交价受供需、时点、交易方式等因素影响。';

export function getModel(modelId: string): ModelSpec | undefined {
  return MODELS.find((model) => model.id === modelId);
}

export function getStoragePrice(model: ModelSpec, storage: string): number | null {
  return model.storages.find((item) => item.label === storage)?.basePrice ?? null;
}

export function getCaptureStep(key: string): CaptureStep | undefined {
  return CAPTURE_STEPS.find((step) => step.key === key);
}

export function getChallengeItem(key: string): ChallengeItemSpec | undefined {
  return CHALLENGE_ITEMS.find((item) => item.key === key);
}

export function getTestSpec(key: string): FunctionTestSpec | undefined {
  return FUNCTION_TESTS.find((test) => test.key === key);
}
