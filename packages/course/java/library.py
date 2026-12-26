# Makes the class library javac sees: TeaVM's own, without the packages that lead to JavaScript.
import gzip, struct, sys
data, at, kept, left = gzip.decompress(open(sys.argv[1], 'rb').read()), 0, {}, 0
while at < len(data):
  long = struct.unpack('>H', data[at:at + 2])[0]
  name = data[at + 2:at + 2 + long].decode()
  end = at + 6 + long + struct.unpack('>I', data[at + 2 + long:at + 6 + long])[0]
  if name.startswith('org/teavm/'): left += 1
  else: kept[name] = data[at:end]
  at = end
open(sys.argv[2], 'wb').write(gzip.compress(b''.join(kept[name] for name in sorted(kept)), 9, mtime=0))
print('left out', left, 'kept', len(kept))
