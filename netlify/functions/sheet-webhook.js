// このファイルはスプレッドシート連携廃止に伴い不要となったため無効化されました。
// ファイル自体を削除しても問題ありません。
exports.handler = async () => {
  return {
    statusCode: 410,
    body: JSON.stringify({ error: "This endpoint has been deprecated and disabled." })
  };
};
