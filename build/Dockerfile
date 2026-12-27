# 圧縮用の道具だけを入れたイメージ。版はlockファイルとハッシュで固定し、導入時のスクリプトは動かさない
FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
WORKDIR /tool
COPY package.json package-lock.json .npmrc ./
RUN npm ci --ignore-scripts
COPY build.mjs english.mjs ./
CMD ["node", "build.mjs"]
