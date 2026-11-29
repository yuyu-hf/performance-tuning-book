import assert from 'node:assert/strict'
import test from 'node:test'
import type { GachaListItem } from './api/client'
import { sortGachaList } from './sortGachaList.ts'

const gachas: GachaListItem[] = [
  { id: 1, category_id: 1, category_name: 'スタンダード', name: '定番ガチャ', draw_coin: 500, slots: 8, remaining_slots: 7, draw_count: 1, is_featured: false, released_at: '2026-04-01T00:00:00Z' },
  { id: 2, category_id: 1, category_name: 'スタンダード', name: '初心者応援ガチャ', draw_coin: 250, slots: 4, remaining_slots: 4, draw_count: 0, is_featured: false, released_at: '2026-04-01T00:00:00Z' },
  { id: 3, category_id: 2, category_name: '期間限定', name: '夏祭りスペシャル', draw_coin: 120, slots: 10, remaining_slots: 7, draw_count: 3, is_featured: true, released_at: '2026-06-01T00:00:00Z' },
  { id: 4, category_id: 2, category_name: '期間限定', name: '早期完売ガチャ', draw_coin: 100, slots: 3, remaining_slots: 0, draw_count: 3, is_featured: false, released_at: '2026-03-01T00:00:00Z' },
  { id: 5, category_id: 3, category_name: 'プレミアム', name: '人気ガチャ', draw_coin: 950, slots: 5, remaining_slots: 5, draw_count: 0, is_featured: true, released_at: '2026-05-01T00:00:00Z' },
  { id: 6, category_id: 3, category_name: 'プレミアム', name: '殿堂入りコレクション', draw_coin: 200, slots: 2, remaining_slots: 0, draw_count: 2, is_featured: true, released_at: '2026-07-01T00:00:00Z' },
]

test('在庫ありの注目、在庫あり、売り切れの順', () => {
  assert.deepEqual(sortGachaList(gachas).map((gacha) => gacha.name), [
    '夏祭りスペシャル',
    '人気ガチャ',
    '定番ガチャ',
    '初心者応援ガチャ',
    '殿堂入りコレクション',
    '早期完売ガチャ',
  ])
})

test('スタンダードは定番、初心者応援の順', () => {
  const standard = gachas.filter((gacha) => gacha.category_name === 'スタンダード')
  assert.deepEqual(sortGachaList(standard).map((gacha) => gacha.name), ['定番ガチャ', '初心者応援ガチャ'])
})

test('期間限定は夏祭りスペシャル、早期完売の順', () => {
  const limited = gachas.filter((gacha) => gacha.category_name === '期間限定')
  assert.deepEqual(sortGachaList(limited).map((gacha) => gacha.name), ['夏祭りスペシャル', '早期完売ガチャ'])
})

test('プレミアムは人気、殿堂入りの順', () => {
  const premium = gachas.filter((gacha) => gacha.category_name === 'プレミアム')
  assert.deepEqual(sortGachaList(premium).map((gacha) => gacha.name), ['人気ガチャ', '殿堂入りコレクション'])
})
