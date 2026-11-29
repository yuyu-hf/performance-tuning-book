#!/usr/bin/env python3

# 「ガチャステーション」の負荷試験用のシードデータを作成するスクリプトです。
# 負荷試験用のシードデータの作り方を説明します。
#
# 作成するユーザーは3,000人です。
# 負荷試験開始時に各ユーザーが保持しているコインは10,000です。
#
# 作成するガチャは次の13個です。
#
# | カテゴリ | ガチャ名 | 総口数 | S賞 | A賞 | B賞 | C賞 |
# | --- | --- | ---: | ---: | ---: | ---: | ---: |
# | スタンダード | デモガチャ | 15000 | 150 | 750 | 2970 | 11130 |
# | スタンダード | 初心者応援ガチャ | 25000 | 250 | 1250 | 4975 | 18525 |
# | 期間限定 | 夏祭りスペシャル | 12000 | 120 | 600 | 2360 | 8920 |
# | 期間限定 | 月間ピックアップ | 18000 | 180 | 900 | 3555 | 13365 |
# | プレミアム | 人気ガチャ | 100000 | 950 | 5000 | 20000 | 74050 |
# | プレミアム | SSレア狙い | 35000 | 350 | 1751 | 7000 | 25899 |
# | スタンダード | コスパ枠 | 25000 | 250 | 1205 | 5000 | 18545 |
# | 期間限定 | コラボ第1弾 | 14000 | 160 | 680 | 2800 | 10360 |
# | プレミアム | 殿堂入りコレクション | 20000 | 200 | 960 | 4000 | 14840 |
# | スタンダード | 定番ガチャ | 50000 | 502 | 2487 | 10004 | 37007 |
# | 期間限定 | 少量ガチャ | 12 | 2 | 2 | 4 | 4 |
# | 期間限定 | イベントガチャ | 100000 | 1026 | 5000 | 20000 | 73974 |
# | 期間限定 | 完売ガチャ | 1070280 | 0 | 0 | 0 | 1070280 |
#
# 「ガチャステーション」にはガチャの履歴やコインの交換履歴などアプリケーションを利用し続けるとレコードが増え続け、読み取りの負荷が増えるDBのテーブルがあります。
# アプリケーションを運用し続けた後の負荷を再現するために負荷試験開始前にガチャを引いて履歴のレコードを増やします。
#
# | ガチャ | 総口数 | 引き終わった口数 | 残口数 | 必要なコイン数 |
# | --- | ---: | ---: | ---: | ---: |
# | デモガチャ | 15000 | 7500 | 7500 | 50 |
# | 初心者応援ガチャ | 25000 | 12500 | 12500 | 30 |
# | 夏祭りスペシャル | 12000 | 6000 | 6000 | 80 |
# | 月間ピックアップ | 18000 | 9000 | 9000 | 60 |
# | 人気ガチャ | 100000 | 6920 | 93080 | 100 |
# | SSレア狙い | 35000 | 17500 | 17500 | 150 |
# | コスパ枠 | 25000 | 12500 | 12500 | 40 |
# | コラボ第1弾 | 14000 | 7000 | 7000 | 90 |
# | 殿堂入りコレクション | 20000 | 10000 | 10000 | 120 |
# | 定番ガチャ | 50000 | 30000 | 20000 | 20 |
# | 少量ガチャ | 12 | 0 | 12 | 70 |
# | イベントガチャ | 100000 | 0 | 100000 | 100 |
# | 完売ガチャ | 1070280 | 1070280 | 0 | 100 |
# | 合計 | 1484292 | 1189200 | 295092 | |
#
# 各ユーザーが事前にガチャを引く回数は次のように決めました。
#
# | ユーザー | 事前にガチャを引く回数 |
# | --- | ---: |
# | 1–900 | 20 |
# | 901–1650 | 100 |
# | 1651–2325 | 400 |
# | 2326–2730 | 1000 |
# | 2731–2946 | 1500 |
# | 2947–3000 | 1800 |


from __future__ import annotations

import os
import random
import sys
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path

SEED_SQL = Path(__file__).resolve().parent / "seed.sql"
ROWS_PER_INSERT = int(os.environ.get("ROWS_PER_INSERT", "100"))

# 事前に生成するユーザー数
USER_COUNT = 3000

# 負荷試験開始時に各ユーザーが保持しているコイン
REMAINING_COIN = 10000

# +----------------------+
# | ガチャの設定値　　　        　|
# +----------------------+

# (id, ガチャのカテゴリ名)
GACHA_CATEGORIES = (
    (1, 'スタンダード'),
    (2, '期間限定'),
    (3, 'プレミアム'),
)

# (id, 賞名)
PRIZE_RANKS = (
    (1, 'S賞'),
    (2, 'A賞'),
    (3, 'B賞'),
    (4, 'C賞'),
)

# (ユーザーIDの開始番号, ユーザーIDの終了番号, ユーザーのティア, 事前にガチャを引く回数)
PRIOR_DRAWS_BY_USER_TIERS = (
    (1, 900, "shin", 20),
    (901, 1650, "light", 100),
    (1651, 2325, "middle", 400),
    (2326, 2730, "core", 1000),
    (2731, 2946, "heavy", 1500),
    (2947, 3000, "ultra", 1800),
)

# (id, ガチャのカテゴリのID, ガチャ名, 最低保証のコイン, 1回ガチャを引くのに必要なコイン, ガチャの総口数, 事前にガチャを引く口数, 注目フラグ, 公開からの経過時間)
GACHAS = (
    (1, 1, 'デモガチャ', 30, 50, 15000, 7500, False, timedelta(days=25)),
    (2, 1, '初心者応援ガチャ', 22, 30, 25000, 12500, False, timedelta(days=12)),
    (3, 2, '夏祭りスペシャル', 28, 80, 12000, 6000, False, timedelta(days=6)),
    (4, 2, '月間ピックアップ', 25, 60, 18000, 9000, False, timedelta(days=2)),
    (5, 3, '人気ガチャ', 30, 100, 100000, 6920, True, timedelta(days=1)),
    (6, 3, 'SSレア狙い', 20, 150, 35000, 17500, True, timedelta(days=3)),
    (7, 1, 'コスパ枠', 19, 40, 25000, 12500, False, timedelta(days=18)),
    (8, 2, 'コラボ第1弾', 30, 90, 14000, 7000, False, timedelta(days=4)),
    (9, 3, '殿堂入りコレクション', 27, 120, 20000, 10000, False, timedelta(days=20)),
    (10, 1, '定番ガチャ', 22, 20, 50000, 30000, False, timedelta(days=120)),
    (11, 2, '少量ガチャ', 21, 70, 12, 0, False, timedelta(days=10)),
    (12, 2, 'イベントガチャ', 32, 100, 100000, 0, True, timedelta(minutes=30)),
    (13, 2, '完売ガチャ', 10, 100, 1070280, 1070280, False, timedelta(days=10)),
)

# (id, グッズ名)
GOODS = (
    (1, 'SS狙いステッカー'),
    (2, 'SS狙いトロフィー'),
    (3, 'SS狙いラバーストラップ'),
    (4, 'うちわ型ラバー'),
    (5, 'お得特大フィギュア'),
    (6, 'はじめての特大フィギュア'),
    (7, 'まとめ買い缶バッジ'),
    (8, 'ゆかた柄ストラップ'),
    (9, 'キーホルダー'),
    (10, 'キーホルダー（コスパ枠）'),
    (11, 'キーホルダー（コラボ第1弾）'),
    (12, 'キーホルダー（人気ガチャ）'),
    (13, 'キーホルダー（少量ガチャ）'),
    (14, 'キーホルダー（殿堂入りコレクション）'),
    (15, 'キーホルダー（定番ガチャ）'),
    (16, 'クリアカード'),
    (17, 'クリアカード（人気ガチャ）'),
    (18, 'クリアカード（殿堂入りコレクション）'),
    (19, 'クリアカード（定番ガチャ）'),
    (20, 'クリアファイル'),
    (21, 'クリアファイル（コスパ枠）'),
    (22, 'クリアファイル（コラボ第1弾）'),
    (23, 'クリアファイル（人気ガチャ）'),
    (24, 'クリアファイル（初心者応援ガチャ）'),
    (25, 'クリアファイル（少量ガチャ）'),
    (26, 'クリアファイル（殿堂入りコレクション）'),
    (27, 'クリアファイル（定番ガチャ）'),
    (28, 'コスパ王スタチュー'),
    (29, 'コラボ描き下ろしボード'),
    (30, 'コラボ特大フィギュア'),
    (31, 'コラボ缶バッジ'),
    (32, 'シール'),
    (33, 'シールセット'),
    (34, 'シールセット（月間ピックアップ）'),
    (35, 'シール（コスパ枠）'),
    (36, 'シール（コラボ第1弾）'),
    (37, 'シール（人気ガチャ）'),
    (38, 'シール（少量ガチャ）'),
    (39, 'シール（殿堂入りコレクション）'),
    (40, 'シール（定番ガチャ）'),
    (41, 'ステッカー'),
    (42, 'ステッカー（コスパ枠）'),
    (43, 'ステッカー（コラボ第1弾）'),
    (44, 'ステッカー（人気ガチャ）'),
    (45, 'ステッカー（初心者応援ガチャ）'),
    (46, 'ステッカー（少量ガチャ）'),
    (47, 'ステッカー（月間ピックアップ）'),
    (48, 'ステッカー（殿堂入りコレクション）'),
    (49, 'ステッカー（定番ガチャ）'),
    (50, 'スポットライトタペストリー'),
    (51, 'デイリーアクスタ'),
    (52, 'デイリーゴールド像'),
    (53, 'デイリー缶バッジ'),
    (54, 'トートバッグ'),
    (55, 'トートバッグ（コスパ枠）'),
    (56, 'トートバッグ（人気ガチャ）'),
    (57, 'トートバッグ（殿堂入りコレクション）'),
    (58, 'トートバッグ（定番ガチャ）'),
    (59, 'ビギナーズゴールドトロフィー'),
    (60, 'ピックアップスタチュー'),
    (61, 'ピックアップストラップ'),
    (62, 'プレミアムスタチュー'),
    (63, 'ホロクリアファイル'),
    (64, 'ポストカード'),
    (65, 'ポストカード（コスパ枠）'),
    (66, 'ポストカード（コラボ第1弾）'),
    (67, 'ポストカード（人気ガチャ）'),
    (68, 'ポストカード（初心者応援ガチャ）'),
    (69, 'ポストカード（少量ガチャ）'),
    (70, 'ポストカード（月間ピックアップ）'),
    (71, 'ポストカード（殿堂入りコレクション）'),
    (72, 'ポストカード（定番ガチャ）'),
    (73, 'ミニタオル'),
    (74, 'ミニタオル（コスパ枠）'),
    (75, 'ミニタオル（コラボ第1弾）'),
    (76, 'ミニタオル（人気ガチャ）'),
    (77, 'ミニタオル（初心者応援ガチャ）'),
    (78, 'ミニタオル（少量ガチャ）'),
    (79, 'ミニタオル（月間ピックアップ）'),
    (80, 'ミニタオル（殿堂入りコレクション）'),
    (81, 'ミニタオル（定番ガチャ）'),
    (82, 'メタルキーホルダー'),
    (94, 'ラバーストラップ'),
    (95, 'ラバーストラップ（コスパ枠）'),
    (96, 'ラバーストラップ（コラボ第1弾）'),
    (97, 'ラバーストラップ（人気ガチャ）'),
    (98, 'ラバーストラップ（初心者応援ガチャ）'),
    (99, 'ラバーストラップ（少量ガチャ）'),
    (100, 'ラバーストラップ（殿堂入りコレクション）'),
    (101, 'ラバーストラップ（定番ガチャ）'),
    (102, 'レア描き下ろしタペ'),
    (103, 'レア缶バッジ'),
    (104, 'レア缶バッジ（少量ガチャ）'),
    (105, '両作品融合スタチュー'),
    (106, '人気No.1アクスタ'),
    (107, '人気缶バッジセット'),
    (108, '今日の描き下ろし'),
    (109, '今月の描き下ろしボード'),
    (110, '伝説級メガフィギュア'),
    (111, '光るアクリルボード'),
    (112, '光翼ボード'),
    (113, '冥王の立体像'),
    (114, '冥界ポストカード'),
    (115, '刻印シールセット'),
    (116, '勝利のトロフィー'),
    (117, '卓上アクリル'),
    (118, '卓上プレート'),
    (119, '夏祭りトロフィー'),
    (120, '夏色タオル'),
    (121, '完売間近トロフィー'),
    (122, '実用タペストリー'),
    (123, '幻の特大フィギュア'),
    (124, '応援うちわ'),
    (125, '打ち上げ花火ボード'),
    (126, '描き下ろしキャンバス'),
    (127, '描き下ろしタペストリー'),
    (128, '描き下ろしタペストリー（人気ガチャ）'),
    (129, '描き下ろしミニボード'),
    (130, '早押しスタチュー'),
    (131, '月替わり缶バッジ'),
    (132, '月間限定特大フィギュア'),
    (133, '栄誉アクスタ'),
    (134, '極光アクリルボード'),
    (135, '歴代描き下ろしボード'),
    (136, '殿堂トロフィー'),
    (137, '殿堂トロフィー（殿堂入りコレクション）'),
    (138, '殿堂入りメガフィギュア'),
    (139, '殿堂缶バッジ'),
    (140, '毎日チャレンジ特大フィギュア'),
    (141, '永久保存スタチュー'),
    (142, '浴衣姿アクスタ'),
    (143, '浴衣柄クリアファイル'),
    (144, '特大デモフィギュア'),
    (145, '王座プレミアムスタチュー'),
    (146, '祭りシール'),
    (147, '縁日ポストカード'),
    (148, '縁日提灯タペストリー'),
    (149, '縁日缶バッジ'),
    (150, '缶バッジ'),
    (151, '缶バッジ3個セット'),
    (152, '花火ステッカー'),
    (153, '花火モチーフ特大フィギュア'),
    (154, '覇剣プレミアムフィギュア'),
    (155, '記念タペストリー'),
    (156, '記念トロフィー'),
    (157, '記念トート'),
    (158, '連続ログイントロフィー'),
    (159, '選出トロフィー'),
    (160, '金魚すくいプレミアム像'),
    (161, '金魚キーホルダー'),
    (162, '降臨ミニタオル'),
    (163, '限定アクスタ'),
    (164, '限定クリアファイル'),
    (165, '高還元トロフィー'),
    (166, '魂宿るクリアカード'),
    (167, 'イベント限定メガフィギュア'),
    (168, 'イベント王座スタチュー'),
    (169, 'イベントNo.1アクスタ'),
    (170, 'イベント記念トロフィー'),
    (171, 'イベント描き下ろしタペ'),
    (172, 'イベント光翼ボード'),
    (173, 'イベント缶バッジセット'),
    (174, 'イベントラバーストラップ'),
    (175, 'イベントクリアファイル'),
    (176, 'イベントキーホルダー'),
    (177, 'イベントステッカー'),
    (178, 'イベントポストカード'),
    (179, 'イベントミニタオル'),
    (180, 'イベントシール'),
    (181, 'イベントトートバッグ'),
    (182, 'イベントクリアカード'),
    (183, '完売ガチャ景品'),
)

# (ガチャのID, ガチャ名, 景品のグッズのID, グッズ名, 景品と交換できるコイン, 賞のID, 賞, 口数)
PRIZES = (
    (1, 'デモガチャ', 144, '特大デモフィギュア', 512, 1, 'S賞', 90),
    (1, 'デモガチャ', 62, 'プレミアムスタチュー', 519, 1, 'S賞', 60),
    (1, 'デモガチャ', 111, '光るアクリルボード', 192, 2, 'A賞', 270),
    (1, 'デモガチャ', 126, '描き下ろしキャンバス', 199, 2, 'A賞', 240),
    (1, 'デモガチャ', 116, '勝利のトロフィー', 206, 2, 'A賞', 240),
    (1, 'デモガチャ', 151, '缶バッジ3個セット', 67, 3, 'B賞', 720),
    (1, 'デモガチャ', 94, 'ラバーストラップ', 74, 3, 'B賞', 750),
    (1, 'デモガチャ', 20, 'クリアファイル', 81, 3, 'B賞', 750),
    (1, 'デモガチャ', 117, '卓上アクリル', 88, 3, 'B賞', 750),
    (1, 'デモガチャ', 41, 'ステッカー', 30, 4, 'C賞', 2226),
    (1, 'デモガチャ', 73, 'ミニタオル', 37, 4, 'C賞', 2226),
    (1, 'デモガチャ', 64, 'ポストカード', 44, 4, 'C賞', 2226),
    (1, 'デモガチャ', 33, 'シールセット', 51, 4, 'C賞', 2226),
    (1, 'デモガチャ', 54, 'トートバッグ', 58, 4, 'C賞', 2226),
    (2, '初心者応援ガチャ', 6, 'はじめての特大フィギュア', 504, 1, 'S賞', 125),
    (2, '初心者応援ガチャ', 59, 'ビギナーズゴールドトロフィー', 511, 1, 'S賞', 125),
    (2, '初心者応援ガチャ', 124, '応援うちわ', 184, 2, 'A賞', 625),
    (2, '初心者応援ガチャ', 127, '描き下ろしタペストリー', 191, 2, 'A賞', 625),
    (2, '初心者応援ガチャ', 150, '缶バッジ', 59, 3, 'B賞', 1225),
    (2, '初心者応援ガチャ', 98, 'ラバーストラップ（初心者応援ガチャ）', 66, 3, 'B賞', 1250),
    (2, '初心者応援ガチャ', 24, 'クリアファイル（初心者応援ガチャ）', 73, 3, 'B賞', 1250),
    (2, '初心者応援ガチャ', 9, 'キーホルダー', 80, 3, 'B賞', 1250),
    (2, '初心者応援ガチャ', 45, 'ステッカー（初心者応援ガチャ）', 22, 4, 'C賞', 4632),
    (2, '初心者応援ガチャ', 68, 'ポストカード（初心者応援ガチャ）', 29, 4, 'C賞', 4631),
    (2, '初心者応援ガチャ', 77, 'ミニタオル（初心者応援ガチャ）', 36, 4, 'C賞', 4631),
    (2, '初心者応援ガチャ', 32, 'シール', 43, 4, 'C賞', 4631),
    (3, '夏祭りスペシャル', 153, '花火モチーフ特大フィギュア', 510, 1, 'S賞', 80),
    (3, '夏祭りスペシャル', 160, '金魚すくいプレミアム像', 517, 1, 'S賞', 40),
    (3, '夏祭りスペシャル', 142, '浴衣姿アクスタ', 190, 2, 'A賞', 160),
    (3, '夏祭りスペシャル', 148, '縁日提灯タペストリー', 197, 2, 'A賞', 160),
    (3, '夏祭りスペシャル', 119, '夏祭りトロフィー', 204, 2, 'A賞', 160),
    (3, '夏祭りスペシャル', 125, '打ち上げ花火ボード', 211, 2, 'A賞', 120),
    (3, '夏祭りスペシャル', 4, 'うちわ型ラバー', 65, 3, 'B賞', 600),
    (3, '夏祭りスペシャル', 149, '縁日缶バッジ', 72, 3, 'B賞', 600),
    (3, '夏祭りスペシャル', 143, '浴衣柄クリアファイル', 79, 3, 'B賞', 600),
    (3, '夏祭りスペシャル', 161, '金魚キーホルダー', 86, 3, 'B賞', 560),
    (3, '夏祭りスペシャル', 152, '花火ステッカー', 28, 4, 'C賞', 1808),
    (3, '夏祭りスペシャル', 147, '縁日ポストカード', 35, 4, 'C賞', 1808),
    (3, '夏祭りスペシャル', 120, '夏色タオル', 42, 4, 'C賞', 1768),
    (3, '夏祭りスペシャル', 146, '祭りシール', 49, 4, 'C賞', 1768),
    (3, '夏祭りスペシャル', 8, 'ゆかた柄ストラップ', 56, 4, 'C賞', 1768),
    (4, '月間ピックアップ', 132, '月間限定特大フィギュア', 507, 1, 'S賞', 90),
    (4, '月間ピックアップ', 60, 'ピックアップスタチュー', 514, 1, 'S賞', 90),
    (4, '月間ピックアップ', 109, '今月の描き下ろしボード', 187, 2, 'A賞', 315),
    (4, '月間ピックアップ', 159, '選出トロフィー', 194, 2, 'A賞', 315),
    (4, '月間ピックアップ', 50, 'スポットライトタペストリー', 201, 2, 'A賞', 270),
    (4, '月間ピックアップ', 131, '月替わり缶バッジ', 62, 3, 'B賞', 900),
    (4, '月間ピックアップ', 61, 'ピックアップストラップ', 69, 3, 'B賞', 900),
    (4, '月間ピックアップ', 164, '限定クリアファイル', 76, 3, 'B賞', 855),
    (4, '月間ピックアップ', 118, '卓上プレート', 83, 3, 'B賞', 900),
    (4, '月間ピックアップ', 47, 'ステッカー（月間ピックアップ）', 25, 4, 'C賞', 2258),
    (4, '月間ピックアップ', 70, 'ポストカード（月間ピックアップ）', 32, 4, 'C賞', 2258),
    (4, '月間ピックアップ', 79, 'ミニタオル（月間ピックアップ）', 39, 4, 'C賞', 2213),
    (4, '月間ピックアップ', 34, 'シールセット（月間ピックアップ）', 46, 4, 'C賞', 2212),
    (4, '月間ピックアップ', 16, 'クリアカード', 53, 4, 'C賞', 2212),
    (4, '月間ピックアップ', 157, '記念トート', 60, 4, 'C賞', 2212),
    (5, '人気ガチャ', 110, '伝説級メガフィギュア', 512, 1, 'S賞', 500),
    (5, '人気ガチャ', 145, '王座プレミアムスタチュー', 519, 1, 'S賞', 450),
    (5, '人気ガチャ', 106, '人気No.1アクスタ', 192, 2, 'A賞', 1250),
    (5, '人気ガチャ', 136, '殿堂トロフィー', 199, 2, 'A賞', 1250),
    (5, '人気ガチャ', 128, '描き下ろしタペストリー（人気ガチャ）', 206, 2, 'A賞', 1250),
    (5, '人気ガチャ', 112, '光翼ボード', 213, 2, 'A賞', 1250),
    (5, '人気ガチャ', 107, '人気缶バッジセット', 67, 3, 'B賞', 5000),
    (5, '人気ガチャ', 97, 'ラバーストラップ（人気ガチャ）', 74, 3, 'B賞', 5000),
    (5, '人気ガチャ', 23, 'クリアファイル（人気ガチャ）', 81, 3, 'B賞', 5000),
    (5, '人気ガチャ', 12, 'キーホルダー（人気ガチャ）', 88, 3, 'B賞', 5000),
    (5, '人気ガチャ', 44, 'ステッカー（人気ガチャ）', 30, 4, 'C賞', 12359),
    (5, '人気ガチャ', 67, 'ポストカード（人気ガチャ）', 37, 4, 'C賞', 12359),
    (5, '人気ガチャ', 76, 'ミニタオル（人気ガチャ）', 44, 4, 'C賞', 12358),
    (5, '人気ガチャ', 37, 'シール（人気ガチャ）', 51, 4, 'C賞', 12358),
    (5, '人気ガチャ', 56, 'トートバッグ（人気ガチャ）', 58, 4, 'C賞', 12308),
    (5, '人気ガチャ', 17, 'クリアカード（人気ガチャ）', 65, 4, 'C賞', 12308),
    (6, 'SSレア狙い', 113, '冥王の立体像', 502, 1, 'S賞', 175),
    (6, 'SSレア狙い', 154, '覇剣プレミアムフィギュア', 509, 1, 'S賞', 175),
    (6, 'SSレア狙い', 2, 'SS狙いトロフィー', 182, 2, 'A賞', 613),
    (6, 'SSレア狙い', 134, '極光アクリルボード', 189, 2, 'A賞', 569),
    (6, 'SSレア狙い', 102, 'レア描き下ろしタペ', 196, 2, 'A賞', 569),
    (6, 'SSレア狙い', 103, 'レア缶バッジ', 57, 3, 'B賞', 1750),
    (6, 'SSレア狙い', 3, 'SS狙いラバーストラップ', 64, 3, 'B賞', 1750),
    (6, 'SSレア狙い', 63, 'ホロクリアファイル', 71, 3, 'B賞', 1750),
    (6, 'SSレア狙い', 82, 'メタルキーホルダー', 78, 3, 'B賞', 1750),
    (6, 'SSレア狙い', 1, 'SS狙いステッカー', 20, 4, 'C賞', 5216),
    (6, 'SSレア狙い', 114, '冥界ポストカード', 27, 4, 'C賞', 5216),
    (6, 'SSレア狙い', 162, '降臨ミニタオル', 34, 4, 'C賞', 5172),
    (6, 'SSレア狙い', 115, '刻印シールセット', 41, 4, 'C賞', 5172),
    (6, 'SSレア狙い', 166, '魂宿るクリアカード', 48, 4, 'C賞', 5123),
    (7, 'コスパ枠', 5, 'お得特大フィギュア', 501, 1, 'S賞', 125),
    (7, 'コスパ枠', 28, 'コスパ王スタチュー', 508, 1, 'S賞', 125),
    (7, 'コスパ枠', 165, '高還元トロフィー', 181, 2, 'A賞', 371),
    (7, 'コスパ枠', 129, '描き下ろしミニボード', 188, 2, 'A賞', 417),
    (7, 'コスパ枠', 122, '実用タペストリー', 195, 2, 'A賞', 417),
    (7, 'コスパ枠', 7, 'まとめ買い缶バッジ', 56, 3, 'B賞', 1250),
    (7, 'コスパ枠', 95, 'ラバーストラップ（コスパ枠）', 63, 3, 'B賞', 1250),
    (7, 'コスパ枠', 21, 'クリアファイル（コスパ枠）', 70, 3, 'B賞', 1250),
    (7, 'コスパ枠', 10, 'キーホルダー（コスパ枠）', 77, 3, 'B賞', 1250),
    (7, 'コスパ枠', 42, 'ステッカー（コスパ枠）', 19, 4, 'C賞', 3718),
    (7, 'コスパ枠', 65, 'ポストカード（コスパ枠）', 26, 4, 'C賞', 3718),
    (7, 'コスパ枠', 74, 'ミニタオル（コスパ枠）', 33, 4, 'C賞', 3717),
    (7, 'コスパ枠', 35, 'シール（コスパ枠）', 40, 4, 'C賞', 3717),
    (7, 'コスパ枠', 55, 'トートバッグ（コスパ枠）', 47, 4, 'C賞', 3675),
    (8, 'コラボ第1弾', 30, 'コラボ特大フィギュア', 512, 1, 'S賞', 80),
    (8, 'コラボ第1弾', 105, '両作品融合スタチュー', 519, 1, 'S賞', 80),
    (8, 'コラボ第1弾', 29, 'コラボ描き下ろしボード', 192, 2, 'A賞', 360),
    (8, 'コラボ第1弾', 156, '記念トロフィー', 199, 2, 'A賞', 320),
    (8, 'コラボ第1弾', 31, 'コラボ缶バッジ', 67, 3, 'B賞', 720),
    (8, 'コラボ第1弾', 96, 'ラバーストラップ（コラボ第1弾）', 74, 3, 'B賞', 720),
    (8, 'コラボ第1弾', 22, 'クリアファイル（コラボ第1弾）', 81, 3, 'B賞', 680),
    (8, 'コラボ第1弾', 11, 'キーホルダー（コラボ第1弾）', 88, 3, 'B賞', 680),
    (8, 'コラボ第1弾', 43, 'ステッカー（コラボ第1弾）', 30, 4, 'C賞', 2610),
    (8, 'コラボ第1弾', 66, 'ポストカード（コラボ第1弾）', 37, 4, 'C賞', 2610),
    (8, 'コラボ第1弾', 75, 'ミニタオル（コラボ第1弾）', 44, 4, 'C賞', 2570),
    (8, 'コラボ第1弾', 36, 'シール（コラボ第1弾）', 51, 4, 'C賞', 2570),
    (9, '殿堂入りコレクション', 138, '殿堂入りメガフィギュア', 509, 1, 'S賞', 120),
    (9, '殿堂入りコレクション', 141, '永久保存スタチュー', 516, 1, 'S賞', 80),
    (9, '殿堂入りコレクション', 137, '殿堂トロフィー（殿堂入りコレクション）', 189, 2, 'A賞', 280),
    (9, '殿堂入りコレクション', 135, '歴代描き下ろしボード', 196, 2, 'A賞', 240),
    (9, '殿堂入りコレクション', 155, '記念タペストリー', 203, 2, 'A賞', 200),
    (9, '殿堂入りコレクション', 133, '栄誉アクスタ', 210, 2, 'A賞', 240),
    (9, '殿堂入りコレクション', 139, '殿堂缶バッジ', 64, 3, 'B賞', 1000),
    (9, '殿堂入りコレクション', 100, 'ラバーストラップ（殿堂入りコレクション）', 71, 3, 'B賞', 1000),
    (9, '殿堂入りコレクション', 26, 'クリアファイル（殿堂入りコレクション）', 78, 3, 'B賞', 1000),
    (9, '殿堂入りコレクション', 14, 'キーホルダー（殿堂入りコレクション）', 85, 3, 'B賞', 1000),
    (9, '殿堂入りコレクション', 48, 'ステッカー（殿堂入りコレクション）', 27, 4, 'C賞', 2487),
    (9, '殿堂入りコレクション', 71, 'ポストカード（殿堂入りコレクション）', 34, 4, 'C賞', 2487),
    (9, '殿堂入りコレクション', 80, 'ミニタオル（殿堂入りコレクション）', 41, 4, 'C賞', 2487),
    (9, '殿堂入りコレクション', 39, 'シール（殿堂入りコレクション）', 48, 4, 'C賞', 2487),
    (9, '殿堂入りコレクション', 57, 'トートバッグ（殿堂入りコレクション）', 55, 4, 'C賞', 2446),
    (9, '殿堂入りコレクション', 18, 'クリアカード（殿堂入りコレクション）', 62, 4, 'C賞', 2446),
    (10, '定番ガチャ', 140, '毎日チャレンジ特大フィギュア', 504, 1, 'S賞', 251),
    (10, '定番ガチャ', 52, 'デイリーゴールド像', 511, 1, 'S賞', 251),
    (10, '定番ガチャ', 108, '今日の描き下ろし', 184, 2, 'A賞', 836),
    (10, '定番ガチャ', 158, '連続ログイントロフィー', 191, 2, 'A賞', 820),
    (10, '定番ガチャ', 51, 'デイリーアクスタ', 198, 2, 'A賞', 831),
    (10, '定番ガチャ', 53, 'デイリー缶バッジ', 59, 3, 'B賞', 2501),
    (10, '定番ガチャ', 101, 'ラバーストラップ（定番ガチャ）', 66, 3, 'B賞', 2501),
    (10, '定番ガチャ', 27, 'クリアファイル（定番ガチャ）', 73, 3, 'B賞', 2501),
    (10, '定番ガチャ', 15, 'キーホルダー（定番ガチャ）', 80, 3, 'B賞', 2501),
    (10, '定番ガチャ', 49, 'ステッカー（定番ガチャ）', 22, 4, 'C賞', 6172),
    (10, '定番ガチャ', 72, 'ポストカード（定番ガチャ）', 29, 4, 'C賞', 6167),
    (10, '定番ガチャ', 81, 'ミニタオル（定番ガチャ）', 36, 4, 'C賞', 6167),
    (10, '定番ガチャ', 40, 'シール（定番ガチャ）', 43, 4, 'C賞', 6167),
    (10, '定番ガチャ', 58, 'トートバッグ（定番ガチャ）', 50, 4, 'C賞', 6167),
    (10, '定番ガチャ', 19, 'クリアカード（定番ガチャ）', 57, 4, 'C賞', 6167),
    (11, '少量ガチャ', 123, '幻の特大フィギュア', 503, 1, 'S賞', 1),
    (11, '少量ガチャ', 130, '早押しスタチュー', 510, 1, 'S賞', 1),
    (11, '少量ガチャ', 121, '完売間近トロフィー', 183, 2, 'A賞', 1),
    (11, '少量ガチャ', 163, '限定アクスタ', 190, 2, 'A賞', 1),
    (11, '少量ガチャ', 104, 'レア缶バッジ（少量ガチャ）', 58, 3, 'B賞', 1),
    (11, '少量ガチャ', 99, 'ラバーストラップ（少量ガチャ）', 65, 3, 'B賞', 1),
    (11, '少量ガチャ', 25, 'クリアファイル（少量ガチャ）', 72, 3, 'B賞', 1),
    (11, '少量ガチャ', 13, 'キーホルダー（少量ガチャ）', 79, 3, 'B賞', 1),
    (11, '少量ガチャ', 46, 'ステッカー（少量ガチャ）', 21, 4, 'C賞', 2),
    (11, '少量ガチャ', 69, 'ポストカード（少量ガチャ）', 28, 4, 'C賞', 1),
    (11, '少量ガチャ', 78, 'ミニタオル（少量ガチャ）', 35, 4, 'C賞', 1),
    (12, 'イベントガチャ', 167, 'イベント限定メガフィギュア', 520, 1, 'S賞', 526),
    (12, 'イベントガチャ', 168, 'イベント王座スタチュー', 528, 1, 'S賞', 500),
    (12, 'イベントガチャ', 169, 'イベントNo.1アクスタ', 200, 2, 'A賞', 1250),
    (12, 'イベントガチャ', 170, 'イベント記念トロフィー', 208, 2, 'A賞', 1250),
    (12, 'イベントガチャ', 171, 'イベント描き下ろしタペ', 216, 2, 'A賞', 1250),
    (12, 'イベントガチャ', 172, 'イベント光翼ボード', 224, 2, 'A賞', 1250),
    (12, 'イベントガチャ', 173, 'イベント缶バッジセット', 70, 3, 'B賞', 5000),
    (12, 'イベントガチャ', 174, 'イベントラバーストラップ', 78, 3, 'B賞', 5000),
    (12, 'イベントガチャ', 175, 'イベントクリアファイル', 86, 3, 'B賞', 5000),
    (12, 'イベントガチャ', 176, 'イベントキーホルダー', 94, 3, 'B賞', 5000),
    (12, 'イベントガチャ', 177, 'イベントステッカー', 32, 4, 'C賞', 12335),
    (12, 'イベントガチャ', 178, 'イベントポストカード', 40, 4, 'C賞', 12335),
    (12, 'イベントガチャ', 179, 'イベントミニタオル', 48, 4, 'C賞', 12335),
    (12, 'イベントガチャ', 180, 'イベントシール', 56, 4, 'C賞', 12335),
    (12, 'イベントガチャ', 181, 'イベントトートバッグ', 64, 4, 'C賞', 12317),
    (12, 'イベントガチャ', 182, 'イベントクリアカード', 72, 4, 'C賞', 12317),
    (13, '完売ガチャ', 183, '完売ガチャ景品', 10, 4, 'C賞', 1070280),
)

# +----------------------+
# | DBのテーブルを表すクラス　　　　|
# +----------------------+

@dataclass
class Gachas:
    id: int
    category_id: int
    name: str
    prize_min_guarantee_coin: int
    draw_coin: int
    slots: int
    is_featured: bool
    released_at: datetime


@dataclass
class Goods:
    id: int
    name: str


@dataclass
class GachaGoods:
    id: int
    gacha_id: int
    goods_id: int
    exchangeable_coin: int
    prize_id: int
    drawn_at: datetime | None = None
    draw_order: int | None = None


@dataclass
class Users:
    id: int
    email: str
    created_at: datetime


@dataclass
class Charges:
    id: int
    user_id: int
    amount: int


@dataclass
class CoinHistories:
    id: int
    coin: int
    event: str
    exchanged_at: datetime


@dataclass
class GachaResults:
    id: int
    user_id: int
    gacha_id: int
    goods_id: int
    prize_id: int
    exchangeable_coin: int
    gacha_goods_id: int
    drawn_at: datetime


@dataclass
class ChargesCoinHistories:
    charge_id: int
    coin_history_id: int


@dataclass
class GachaResultsCoinHistories:
    gacha_result_id: int
    coin_history_id: int

# +----------------------+
# | その他　　　　　　　　　　　　　　　　        　|
# +----------------------+

# 事前抽選の1回分。
@dataclass
class PriorDraws:
    user: Users
    gacha: Gachas
    gacha_goods: GachaGoods
    drawn_at: datetime
    prior_draw_index: int


# 抽選結果やチャージは、書き出す前にスロットやコイン履歴の id を外部キーとして持つ。
# 一括 INSERT は採番結果を返さないので、SERIAL に任せずここで id を決める。
# コイン履歴のように複数のループで行を作るテーブルがあるので、テーブルごとの採番をここにまとめる。
def next_id(seq: dict[str, int], key: str) -> int:
    n = seq.get(key, 0) + 1
    seq[key] = n
    return n


class Writer:
    def __init__(self, path: Path):
        self.path = path
        self.fh = path.open("w", encoding="utf-8")
        self.table = ""
        self.cols = ""
        self.buf: list[str] = []

    def close(self) -> None:
        self.flush()
        self.fh.close()

    def flush(self) -> None:
        if not self.buf:
            return
        values = ",\n".join(self.buf)
        self.fh.write(f"INSERT INTO public.{self.table} ({self.cols}) VALUES\n{values};\n")
        self.buf.clear()

    def insert(self, table: str, cols: str, values: list[object]) -> None:
        if self.table != table or self.cols != cols or len(self.buf) >= ROWS_PER_INSERT:
            self.flush()
            self.table = table
            self.cols = cols
        self.buf.append("(" + ", ".join(self._sql_lit(v) for v in values) + ")")

    def raw(self, text: str) -> None:
        self.flush()
        self.fh.write(text)

    @staticmethod
    def _sql_lit(value: object) -> str:
        if value is None:
            return "NULL"
        if isinstance(value, bool):
            return "true" if value else "false"
        if isinstance(value, int):
            return str(value)
        if isinstance(value, datetime):
            stamped = value.astimezone(timezone.utc)
            return "'" + stamped.strftime("%Y-%m-%d %H:%M:%S.%f+00") + "'"
        if isinstance(value, str):
            return "'" + value.replace("'", "''") + "'"
        raise TypeError(type(value))


# シードデータの生成手順。
#
# 1. ガチャの設定値を検証する。
#    1.1 id が重複していない。
#    1.2 名前が重複していない。
#    1.3 ユーザーIDが 1 から USER_COUNT まで連続している。
#    1.4 ガチャのカテゴリ、コイン、口数、公開からの経過時間が成り立ち、事前抽選口数が総口数以内である。
#    1.5 事前抽選の口数の合計がユーザーのティアごとの事前に引いたガチャの口数の合計と一致する。
#    1.6 PRIZES のガチャ名、グッズ名、賞名が id と一致する。
#    1.7 ガチャごとの PRIZES の口数の合計が GACHAS の総口数と一致する。
#    1.8 ガチャの景品の交換可能な最小コイン数とガチャの最低保証コイン数が一致する。
#
# 2. ユーザー、グッズ、ガチャ、ガチャの事前抽選の口を作る。
#    2.1 ユーザーを USER_COUNT 人作る。
#    2.2 GOODS からグッズを作る。
#    2.3 GACHAS からガチャを作る。
#    2.4 PRIZES からガチャの事前抽選の口を作る。
#
# 3. ユーザーの事前に引いたガチャの口を決める。
#    3.1 ガチャごとに事前抽選の口数だけランダムに口を取る。
#    3.2 3.1で取った口の中からガチャごとに事前抽選の口数だけランダムに取る。
#    3.3 3.2で取った口の中からユーザーのティアごとの事前にガチャの口数をランダムに配る。
#
# 4. チャージと抽選結果を作る。
#    4.1 ユーザーごとに、事前抽選で使うコインの合計と最初に引く時刻を集計する。
#    4.2 各ユーザーのチャージ金額を計算する。
#    4.3 チャージと、チャージのコインの交換履歴を作る。
#    4.4 ガチャの抽選結果と、ガチャの抽選で減るコインの交換履歴を作る。
#
# 5. ガチャの事前抽選の口の並び順を決める。
#    5.1 引いた口は抽選結果の drawn_at の早い順、未抽選の口はその後ろをシャッフルして draw_order を振る。
#    5.2 口を gacha_id と draw_order で並べる。次に引く口が同じヒープページに残る。
#
# 6. SQL を書き出す。
#    6.1 テーブルへ INSERT するSQLクエリを生成する。
#    6.2 SERIAL のシーケンスを、ここで決めた id まで進める。
def main() -> None:
    # 1. ガチャの設定値を検証する。
    errors: list[str] = []

    # 1.1 id が重複していない。
    for rows, label in (
        (GACHA_CATEGORIES, "GACHA_CATEGORIES"),
        (PRIZE_RANKS, "PRIZE_RANKS"),
        (GACHAS, "GACHAS"),
        (GOODS, "GOODS"),
    ):
        seen_ids: set[int] = set()
        for row in rows:
            row_id = row[0]
            if row_id in seen_ids:
                errors.append(f"{label} の id {row_id} が重複しています")
            seen_ids.add(row_id)

    # 1.2 名前が重複していない。
    for names, label in (
        ([name for _, name in GACHA_CATEGORIES], "GACHA_CATEGORIES"),
        ([name for _, name in PRIZE_RANKS], "PRIZE_RANKS"),
        ([name for _, _, name, *_ in GACHAS], "GACHAS"),
        ([name for _, name in GOODS], "GOODS"),
    ):
        seen_names: set[str] = set()
        for name in names:
            if name in seen_names:
                errors.append(f"{label} の名前 {name} が重複しています")
            seen_names.add(name)

    # 1.3 ユーザーIDが 1 から USER_COUNT まで連続している。
    gacha_category_ids = {i for i, _ in GACHA_CATEGORIES}
    prize_ranks = {i: name for i, name in PRIZE_RANKS}
    goods_by_id = {i: name for i, name in GOODS}
    gachas_by_id = {
        gacha_id: (category_id, name, pmg, slot_count, prior_draw_count)
        for gacha_id, category_id, name, pmg, _, slot_count, prior_draw_count, _, _ in GACHAS
    }

    next_user_id = 1
    tier_draws = 0
    for start_user_id, end_user_id, tier, draws_num in PRIOR_DRAWS_BY_USER_TIERS:
        if start_user_id != next_user_id or end_user_id < start_user_id or draws_num < 0:
            errors.append(f"ティア {tier} のユーザー範囲 {start_user_id}–{end_user_id} が連続していません")
        else:
            tier_draws += (end_user_id - start_user_id + 1) * draws_num
            next_user_id = end_user_id + 1
    if next_user_id != USER_COUNT + 1:
        errors.append(f"ティアのユーザー範囲が 1 から {USER_COUNT} まで続いていません")

    # 1.4 ガチャのカテゴリ、コイン、口数、公開からの経過時間が成り立ち、事前抽選口数が総口数以内である。
    prior_draws = 0
    for _, category_id, name, pmg, draw_coin, slot_count, prior_draw_count, _, elapsed in GACHAS:
        if category_id not in gacha_category_ids:
            errors.append(f"{name} のカテゴリ id {category_id} が GACHA_CATEGORIES にありません")
        if draw_coin <= 0 or pmg < 0 or slot_count <= 0:
            errors.append(f"{name} のコインまたは口数が不正です")
        if prior_draw_count < 0 or prior_draw_count > slot_count:
            errors.append(f"{name} の事前抽選口数 {prior_draw_count} が総口数 {slot_count} に収まりません")
        if not isinstance(elapsed, timedelta) or elapsed.total_seconds() < 0:
            errors.append(f"{name} の公開からの経過時間が不正です")
        prior_draws += prior_draw_count

    # 1.5 事前抽選の口数の合計がユーザーのティアごとの事前に引いたガチャの口数の合計と一致する。
    if prior_draws != tier_draws:
        errors.append(f"事前抽選の口数 {prior_draws} とティアの合計 {tier_draws} が一致しません")

    # 1.6 PRIZES のガチャ名、グッズ名、賞名が id と一致する。
    slots_by_gacha: dict[int, int] = {}
    min_coin_by_gacha: dict[int, int] = {}
    for gacha_id, gacha_name, goods_id, goods_name, coin, prize_id, prize_name, slot_count in PRIZES:
        gacha = gachas_by_id.get(gacha_id)
        if gacha is None:
            errors.append(f"PRIZES のガチャ id {gacha_id} が GACHAS にありません")
            continue
        _, expected_name, pmg, _, _ = gacha
        if expected_name != gacha_name:
            errors.append(f"PRIZES のガチャ id {gacha_id} の名前が {gacha_name} です。GACHAS では {expected_name} です")
        goods = goods_by_id.get(goods_id)
        if goods is None:
            errors.append(f"{gacha_name} のグッズ id {goods_id} が GOODS にありません")
        elif goods != goods_name:
            errors.append(f"{gacha_name} のグッズ id {goods_id} の名前が {goods_name} です。GOODS では {goods} です")
        if prize_ranks.get(prize_id) != prize_name:
            errors.append(f"{gacha_name} の賞 id {prize_id} が {prize_name} と一致しません")
        if slot_count <= 0:
            errors.append(f"{gacha_name} の {goods_name} の口数が 0 以下です")
        if coin < pmg:
            errors.append(f"{gacha_name} の {goods_name} の交換コイン {coin} が最低保証 {pmg} を下回っています")
        slots_by_gacha[gacha_id] = slots_by_gacha.get(gacha_id, 0) + int(slot_count)
        current_min = min_coin_by_gacha.get(gacha_id)
        min_coin_by_gacha[gacha_id] = coin if current_min is None else min(current_min, coin)

    # 1.7 ガチャごとの PRIZES の口数の合計が GACHAS の総口数と一致する。
    # 1.8 ガチャの景品の交換可能な最小コイン数とガチャの最低保証コイン数が一致する。
    for gacha_id, (_, name, pmg, slot_count, _) in gachas_by_id.items():
        prize_slots = slots_by_gacha.get(gacha_id, 0)
        if prize_slots != slot_count:
            errors.append(f"{name} の PRIZES の口数の合計 {prize_slots} が GACHAS の総口数 {slot_count} と一致しません")
        if min_coin_by_gacha.get(gacha_id) != pmg:
            errors.append(f"{name} の最低交換コインが最低保証 {pmg} と一致しません")

    if errors:
        raise ValueError("ガチャの設定値が不正です\n" + "\n".join(errors))

    now = datetime.now(timezone.utc)
    rng = random.Random(int(os.environ.get("SEED", "1")))
    seq: dict[str, int] = {}
    created = now - timedelta(days=120)

    # 2. ユーザー、グッズ、ガチャを作る。
    # 2.1 ユーザーを USER_COUNT 人作る。
    users: list[Users] = []
    for n in range(1, USER_COUNT + 1):
        users.append(Users(next_id(seq, "users"), f"loadtest-{n:04d}@example.com", created))

    # 2.2 GOODS からグッズを作る。
    goods: list[Goods] = []
    for goods_id, name in GOODS:
        goods.append(Goods(goods_id, name))

    # 2.3 GACHAS からガチャを作る。
    gachas: list[Gachas] = []
    for gacha_id, category_id, name, pmg, draw_coin, slot_count, _, featured, elapsed_since_release in GACHAS:
        gachas.append(
            Gachas(
                gacha_id,
                category_id,
                name,
                pmg,
                draw_coin,
                slot_count,
                featured,
                now - elapsed_since_release,
            )
        )

    # 2.4 PRIZES からガチャの事前抽選の口を作る。
    gacha_goods: list[GachaGoods] = []
    for gacha_id, _, goods_id, _, coin, prize_id, _, slot_count in PRIZES:
        for _ in range(int(slot_count)):
            gacha_goods.append(
                GachaGoods(next_id(seq, "slots"), gacha_id, goods_id, int(coin), prize_id)
            )


    # 3. ユーザーの事前に引いたガチャの口を決める。
    # 3.1 ガチャごとに事前抽選の口数だけ、シャッフル後の先頭から取る。
    prior_draw_count_by_gacha_id: dict[int, int] = {}
    for gacha_id, _, _, _, _, _, prior_draw_count, _, _ in GACHAS:
        prior_draw_count_by_gacha_id[gacha_id] = prior_draw_count

    # 3.2 3.1で取った口の中からガチャごとに事前抽選の口数だけランダムに口を取る。
    rng.shuffle(gacha_goods)

    prior_draw_slots: list[GachaGoods] = []
    for gacha in sorted(gachas, key=lambda g: (g.released_at, g.id)):
        count = prior_draw_count_by_gacha_id[gacha.id]
        if count <= 0:
            continue
        gacha_goods_by_gacha_id = [slot for slot in gacha_goods if slot.gacha_id == gacha.id]
        undrawn_gacha_goods = [slot for slot in gacha_goods_by_gacha_id if slot.drawn_at is None]
        prior_draw_slots.extend(undrawn_gacha_goods[:count])

    # 3.3 3.2で取った口の中からユーザーのティアごとの事前にガチャの口数をランダムに配る。
    rng.shuffle(prior_draw_slots)

    gacha_of = {g.id: g for g in gachas}
    prior_draws: list[PriorDraws] = []
    prior_draw_index = 0
    for start_user_id, end_user_id, _, draws_num in PRIOR_DRAWS_BY_USER_TIERS:
        for user_num in range(start_user_id, end_user_id + 1):
            user = users[user_num - 1]
            for _ in range(draws_num):
                slot = prior_draw_slots[prior_draw_index]
                prior_draw_index += 1
                gacha = gacha_of[slot.gacha_id]
                drawn_at = gacha.released_at + timedelta(hours=1)
                prior_draws.append(PriorDraws(user, gacha, slot, drawn_at, prior_draw_index))


    # 4. チャージとガチャの抽選結果を作る。
    # 4.1 各ユーザーが事前抽選で使う総コイン数と、最初に引く時刻を集計する
    prior_draws.sort(key=lambda prior_draw: prior_draw.prior_draw_index)
    prior_draw_timestamps_by_user_id: dict[int, list[datetime]] = {}
    coin_for_prior_draw_by_user_id: dict[int, int] = {}
    for prior_draw in prior_draws:
        prior_draw_timestamps_by_user_id.setdefault(prior_draw.user.id, []).append(prior_draw.drawn_at)
        coin_for_prior_draw_by_user_id[prior_draw.user.id] = coin_for_prior_draw_by_user_id.get(prior_draw.user.id, 0) + prior_draw.gacha.draw_coin


    # 4.2 各ユーザーのチャージ金額を計算する。
    charges_by_user: list[tuple[Users, int, datetime]] = []
    for user in users:
        prior_draw_timestamps = prior_draw_timestamps_by_user_id.get(user.id)
        coin_for_prior_draw = coin_for_prior_draw_by_user_id.get(user.id, 0)
        first_draw_timestamp = min(prior_draw_timestamps) if prior_draw_timestamps else user.created_at + timedelta(days=1)
        amount = coin_for_prior_draw + REMAINING_COIN
        charges_by_user.append((user, amount, first_draw_timestamp - timedelta(hours=1)))


    # 4.3 チャージと、チャージのコインの交換履歴を作る。
    coin_histories: list[CoinHistories] = []
    charges: list[Charges] = []
    charges_coin_histories: list[ChargesCoinHistories] = []
    for user, amount, timestamp in charges_by_user:
        charge = Charges(next_id(seq, "charges"), user.id, amount)
        charges.append(charge)

        coin = CoinHistories(next_id(seq, "coins"), amount, "charge", timestamp)
        coin_histories.append(coin)

        charges_coin_histories.append(ChargesCoinHistories(charge.id, coin.id))


    # 4.4 ガチャの抽選結果と、ガチャの抽選で減るコインの交換履歴を作る。
    gacha_results: list[GachaResults] = []
    gacha_results_coin_histories: list[GachaResultsCoinHistories] = []
    for prior_draw in prior_draws:
        gacha_result = GachaResults(
            next_id(seq, "results"),
            prior_draw.user.id,
            prior_draw.gacha.id,
            prior_draw.gacha_goods.goods_id,
            prior_draw.gacha_goods.prize_id,
            prior_draw.gacha_goods.exchangeable_coin,
            prior_draw.gacha_goods.id,
            prior_draw.drawn_at,
        )
        gacha_results.append(gacha_result)

        prior_draw.gacha_goods.drawn_at = prior_draw.drawn_at

        coin_history = CoinHistories(next_id(seq, "coins"), prior_draw.gacha.draw_coin, "gacha_draw", prior_draw.drawn_at)
        coin_histories.append(coin_history)

        gacha_results_coin_histories.append(GachaResultsCoinHistories(gacha_result.id, coin_history.id))


    # 5. ガチャの事前抽選の口の並び順を決める。
    # 5.1 引いた口は抽選結果の drawn_at の早い順、未抽選の口はその後ろをシャッフルして draw_order を振る。
    drawn_at_by_gacha_goods_id = {prior_draw.gacha_goods.id: prior_draw.drawn_at for prior_draw in prior_draws}
    for gacha in gachas:
        gacha_goods_by_gacha_id = [slot for slot in gacha_goods if slot.gacha_id == gacha.id]
        
        drawn_gacha_goods = [slot for slot in gacha_goods_by_gacha_id if slot.drawn_at is not None]
        drawn_gacha_goods.sort(key=lambda slot: drawn_at_by_gacha_goods_id[slot.id])

        undrawn_gacha_goods = [slot for slot in gacha_goods_by_gacha_id if slot.drawn_at is None]
        rng.shuffle(undrawn_gacha_goods)
        
        for order, slot in enumerate(drawn_gacha_goods + undrawn_gacha_goods, start=1):
            slot.draw_order = order

    # 5.2 口を gacha_id と draw_order で並べる。次に引く口が同じヒープページに残る。
    gacha_goods.sort(key=lambda slot: (slot.gacha_id, slot.draw_order or 0))


    # 6. SQL を書き出す。
    #　　6.1 テーブルごとに INSERT するSQLクエリを生成する。
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else SEED_SQL
    out.parent.mkdir(parents=True, exist_ok=True)
    sql = Writer(out)
    sql.raw(
        "-- Generated by loadtest/generate_loadtest_seed.py. Do not edit.\n"
        "-- psql \"$DATABASE_URL\" -v ON_ERROR_STOP=1 -f loadtest/seed.sql\n"
        "BEGIN;\n"
    )
    
    for i, gacha_category_name in GACHA_CATEGORIES:
        sql.insert("gacha_categories", "id, name", [i, gacha_category_name])
    
    for prize_id, prize_name in PRIZE_RANKS:
        sql.insert("prizes", "id, name", [prize_id, prize_name])
    
    for user in users:
        sql.insert(
            "users",
            "id, email",
            [user.id, user.email],
        )

    for gacha in gachas:
        sql.insert(
            "gachas",
            "id, category_id, name, prize_min_guarantee_coin, draw_coin, slots, is_featured, released_at",
            [
                gacha.id,
                gacha.category_id,
                gacha.name,
                gacha.prize_min_guarantee_coin,
                gacha.draw_coin,
                gacha.slots,
                gacha.is_featured,
                gacha.released_at,
            ],
        )

    for goods_elem in goods:
        sql.insert(
            "goods",
            "id, name",
            [goods_elem.id, goods_elem.name],
        )

    for coin_history in coin_histories:
        sql.insert(
            "coin_histories",
            "id, coin, event, exchanged_at",
            [coin_history.id, coin_history.coin, coin_history.event, coin_history.exchanged_at],
        )

    for charge in charges:
        sql.insert(
            "charges",
            "id, user_id, amount",
            [charge.id, charge.user_id, charge.amount],
        )

    for charge_coin_history in charges_coin_histories:
        sql.insert(
            "charges_coin_histories",
            "charge_id, coin_history_id",
            [charge_coin_history.charge_id, charge_coin_history.coin_history_id],
        )

    for gacha_goods_elem in gacha_goods:
        sql.insert(
            "gacha_goods",
            "id, gacha_id, goods_id, exchangeable_coin, prize_id, drawn_at, draw_order",
            [
                gacha_goods_elem.id,
                gacha_goods_elem.gacha_id,
                gacha_goods_elem.goods_id,
                gacha_goods_elem.exchangeable_coin,
                gacha_goods_elem.prize_id,
                gacha_goods_elem.drawn_at,
                gacha_goods_elem.draw_order,
            ],
        )

    for gacha_result in gacha_results:
        sql.insert(
            "gacha_results",
            "id, user_id, gacha_id, goods_id, prize_id, exchangeable_coin, gacha_goods_id, drawn_at",
            [
                gacha_result.id,
                gacha_result.user_id,
                gacha_result.gacha_id,
                gacha_result.goods_id,
                gacha_result.prize_id,
                gacha_result.exchangeable_coin,
                gacha_result.gacha_goods_id,
                gacha_result.drawn_at,
            ],
        )

    for gacha_result_coin_history in gacha_results_coin_histories:
        sql.insert(
            "gacha_results_coin_histories",
            "gacha_result_id, coin_history_id",
            [gacha_result_coin_history.gacha_result_id, gacha_result_coin_history.coin_history_id],
        )

    # 6.2 SERIAL のシーケンスを、ここで決めた id まで進める。
    sequences = {
        "gacha_categories_id_seq": max(i for i, _ in GACHA_CATEGORIES),
        "prizes_id_seq": max(i for i, _ in PRIZE_RANKS),
        "users_id_seq": seq.get("users", 1),
        "gachas_id_seq": max(g.id for g in gachas),
        "goods_id_seq": max(g.id for g in goods),
        "coin_histories_id_seq": seq.get("coins", 1),
        "charges_id_seq": seq.get("charges", 1),
        "gacha_results_id_seq": seq.get("results", 1),
        "gacha_goods_id_seq": seq.get("slots", 1),
    }
    sql.flush()
    for name, value in sequences.items():
        sql.raw(f"SELECT pg_catalog.setval('public.{name}', {value}, true);\n")

    sql.raw("COMMIT;\n")

    sql.raw("VACUUM ANALYZE gacha_goods;\n")
    
    sql.close()
    
    print(
        f"wrote {out} users={len(users)} gachas={len(gachas)} "
        f"gacha_goods={len(gacha_goods)} results={len(gacha_results)}",
        file=sys.stderr,
    )


if __name__ == "__main__":
    main()
