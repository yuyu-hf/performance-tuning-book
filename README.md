# performance-tuning-book

[技術書典21](https://techbookfest.org/event/tbf21)で販売する同人誌「いっぬのパフォーマンスチューニング本」で使うサンプルアプリケーションを管理するリポジトリです。

[技術書典21の販売ページ](https://techbookfest.org/product/faxfNJfyqW6VLNXEANcpmh)

## Requirement

- Docker
- Python 3
- psql

## 動作確認した環境

### macOS

- MacBook Pro 14inch M5 Max 64GB
- macOS 27.2.1
- Docker 29.9.1
- Python 3.9.6
- psql 17.11

### Linux

- AWS EC2 c7i.2xlarge
- Ubuntu 26.04.1 LTS(ami-0f74546daf2b007ac)
- Docker 29.1.3
- Python 3.14.4
- psql 18.6

## Webアプリケーションを立ち上げる

```sh
$ docker compose up

$ python3 loadtest/generate_loadtest_seed.py
$ psql "postgres://app:app@127.0.0.1:5432/app?sslmode=disable" -f loadtest/seed.sql
```

## 負荷試験を実行する

```sh
$ ./loadtest/run.sh
```

このコマンドは次の順で進みます。

 1. 前回の負荷試験で残ったデータを消します
 2. ガチャステーションを起動します
 3. 負荷試験用のシードデータを投入します
 4. 最大100人のユーザーが決めた割合でユースケースを実行します
 5. 試験が終わったらガチャステーションを停止します

負荷試験のみ実行する場合は次のコマンドを利用してください。

```sh
$ ./loadtest/run_only_loadtest.sh
```

結果は `loadtest/results/` に出力されます。

## 4章の各ブランチの変更差分

- [add-datadog](https://github.com/yuyu-hf/performance-tuning-book/compare/main...add-datadog)
- [ch04-step1](https://github.com/yuyu-hf/performance-tuning-book/compare/add-datadog...ch04-step1)
- [ch04-step2](https://github.com/yuyu-hf/performance-tuning-book/compare/ch04-step1...ch04-step2)
- [ch04-step3](https://github.com/yuyu-hf/performance-tuning-book/compare/ch04-step2...ch04-step3)
- [ch04-step4](https://github.com/yuyu-hf/performance-tuning-book/compare/ch04-step3...ch04-step4)
- [ch04-step5](https://github.com/yuyu-hf/performance-tuning-book/compare/ch04-step4...ch04-step5)
- [ch04-step6](https://github.com/yuyu-hf/performance-tuning-book/compare/ch04-step5...ch04-step6)
- [ch04-step7](https://github.com/yuyu-hf/performance-tuning-book/compare/ch04-step6...ch04-step7)
- [ch04-step8](https://github.com/yuyu-hf/performance-tuning-book/compare/ch04-step7...ch04-step8)

## License

[MIT](./LICENSE)
