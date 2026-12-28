export const SUI_NETWORK = 'testnet' as const

export const BETTS_PACKAGE_ID =
  '0x276d9b9d4137f6e43b68f17da2f7fe485b2941d077c6b9581cf80c350a665a4d'

export const BETTS_PUBLISH_TX_DIGEST =
  '78WK7S3Njkwp49sympu2snheSBfadkp4G4BtNYLj2Yo7'

export const IDENTITY_REGISTRY_ID =
  '0x254854874f2240918396f3f04b716d07603c0fa4e7809e0e649335f821740500'

export const PLATFORM_CONFIG_ID =
  '0x597accb62bf1d3a29d1a60f215eb2adc6dd53fcd864dff250fa26a257e64a381'

export const TESTNET_USDC_TYPE =
  '0xa1ec7fc00a6f40db9693ad1415d0c193ad3906494428cf252621037bd7117e29::usdc::USDC'

export const BETTS_MODULES = ['escrow', 'identity', 'pocket_dice', 'yeti_pong'] as const

export function suiscanObjectUrl(objectId: string): string {
  return `https://suiscan.xyz/${SUI_NETWORK}/object/${objectId}`
}

export function suiscanTxUrl(digest: string): string {
  return `https://suiscan.xyz/${SUI_NETWORK}/tx/${digest}`
}

export function shortAddress(id: string, head = 8, tail = 6): string {
  if (id.length <= head + tail + 3) return id
  return `${id.slice(0, head)}...${id.slice(-tail)}`
}
