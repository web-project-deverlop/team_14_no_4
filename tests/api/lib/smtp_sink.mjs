import net from 'node:net';

/**
 * Máy chủ SMTP giả: nhận mọi thư rồi bỏ đi, riêng người nhận bắt đầu bằng "fail"
 * bị từ chối để kiểm tra nhánh gửi thư lỗi.
 */
export function startSmtpSink() {
  const sockets = new Set();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => {});
    socket.setEncoding('utf8');

    let buffer = '';
    let readingBody = false;
    socket.write('220 sink\r\n');
    socket.on('data', (text) => {
      buffer += text;
      let end;
      while ((end = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (readingBody) {
          if (line === '.') {
            readingBody = false;
            socket.write('250 ok\r\n');
          }
        } else if (/^DATA/i.test(line)) {
          readingBody = true;
          socket.write('354 go ahead\r\n');
        } else if (/^QUIT/i.test(line)) {
          socket.end('221 bye\r\n');
        } else if (/^RCPT TO:<fail/i.test(line)) {
          socket.write('550 rejected\r\n');
        } else {
          socket.write('250 ok\r\n');
        }
      }
    });
  });

  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      resolve({
        port: server.address().port,
        close: () =>
          new Promise((done) => {
            for (const socket of sockets) socket.destroy();
            server.close(done);
          }),
      });
    });
  });
}
