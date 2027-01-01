# タイ旅 2027

2027/2/15(月)〜2/22(月)、フルムーンパーティー組は2/24(水)まで。バンコク旅行（アユタヤ日帰りつき）の「しおり」（計画案・未予約）。
[qooa-travel2026](https://github.com/bull-012/qooa-travel2026) の構成を参考に、three.js の3D体験を加えています。ビルド不要の静的ファイルです。

- `index.html` しおり本体（日程・フライト候補・宿・予算・ToDo・持ち物・現地情報）
- `world.js` 3Dの世界。9つの場面をスクロールで移動、タップでランタン
- `vendor/three.min.js` three.js 0.188.0（MIT）

日程を変えるときは、`index.html` の `.stop`（3D側の説明）と `days` 配列（日程表）の両方を直します。3Dのメンバーは `world.js` の `MEMBERS`、登場位置は `CREW`。

公開リポジトリのため、本名・顔写真・予約番号・宿の住所・決済情報は載せないこと。元資料は `input/` に置けば git に入りません。

```sh
python3 -m http.server 8000   # → http://localhost:8000
```
