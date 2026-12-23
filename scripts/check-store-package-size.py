#!/usr/bin/env python3
"""商店发行包体积检查（阶段 0，计划 §4.2 / §9.1）。

用标准库 zipfile 将 dist/ 临时打包为压缩 zip（保存到系统临时目录，用完即删，
绝不在仓库留下 zip 文件），输出未压缩/压缩字节与前 20 大文件：
- >= 20MB：退出 1
- > 19MB：强警告
"""
import argparse
import os
import sys
import tempfile
import zipfile

LIMIT_BYTES = 20 * 1024 * 1024
WARN_BYTES = 19 * 1024 * 1024


def main() -> int:
    parser = argparse.ArgumentParser(description='检查商店 dist/ 打包后的 zip 体积')
    parser.add_argument('--dist', default='dist', help='待检查的构建产物目录（默认 dist）')
    args = parser.parse_args()

    dist = os.path.abspath(args.dist)
    if not os.path.isdir(dist):
        print(f'[store-size] 未找到目录 {dist}', file=sys.stderr)
        return 1

    fd, tmp_zip = tempfile.mkstemp(prefix='sr-store-size-', suffix='.zip')
    os.close(fd)
    try:
        entries = []
        with zipfile.ZipFile(tmp_zip, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
            for root, _, files in os.walk(dist):
                for name in sorted(files):
                    full = os.path.join(root, name)
                    rel = os.path.relpath(full, dist).replace(os.sep, '/')
                    zf.write(full, rel)
                    info = zf.getinfo(rel)
                    entries.append((info.compress_size, info.file_size, rel))
        zip_bytes = os.path.getsize(tmp_zip)
        raw_bytes = sum(e[1] for e in entries)
        print(f'[store-size] 目录: {dist}')
        print(f'[store-size] 未压缩: {raw_bytes:,} B ({raw_bytes / 1024 / 1024:.2f} MB)')
        print(f'[store-size] 压缩 zip: {zip_bytes:,} B ({zip_bytes / 1024 / 1024:.2f} MB)，文件数 {len(entries)}')
        print('[store-size] 前 20 大文件（按压缩后字节）：')
        for comp, raw, rel in sorted(entries, reverse=True)[:20]:
            print(f'  {comp / 1024:9.1f} KB (原始 {raw / 1024:9.1f} KB)  {rel}')
        if zip_bytes >= LIMIT_BYTES:
            print(f'[store-size] 失败：压缩 zip >= 20MB ({zip_bytes / 1024 / 1024:.2f} MB)', file=sys.stderr)
            return 1
        if zip_bytes > WARN_BYTES:
            print(f'[store-size] 强警告：压缩 zip > 19MB ({zip_bytes / 1024 / 1024:.2f} MB)，接近 20MB 上限', file=sys.stderr)
        print('[store-size] 通过：压缩 zip < 20MB')
        return 0
    finally:
        try:
            os.remove(tmp_zip)
        except OSError:
            pass


if __name__ == '__main__':
    sys.exit(main())
