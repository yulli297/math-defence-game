# 제미나이 그림 손질: 마젠타 배경 지우기 → 오른쪽 아래 별 워터마크 지우기 → 빈 테두리 잘라내기 → 크기 줄이기
import sys, numpy as np
from PIL import Image
from scipy import ndimage

def key(src, dst, max_side=512):
    a = np.asarray(Image.open(src).convert('RGB')).astype(np.int32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.minimum(r, b) - g                         # 마젠타 정도
    alpha = np.full(r.shape, 255, np.int32)
    # 네 귀퉁이에서 배경색을 읽어서, 그 색과 가까운 곳도 배경으로 봄 (진한 보라 배경 대비)
    corners = np.array([a[8, 8], a[8, -9], a[-9, 8], a[-60, -60]])
    dist = np.min([np.abs(a - c).sum(-1) for c in corners], axis=0)
    full = ((m > 110) & (r > 150) & (b > 150)) | ((dist < 70) & (m > 60))
    part = (~full) & (m > 40) & (r > 90) & (b > 90)
    alpha[full] = 0
    alpha[part] = np.clip(255 * (1 - (m[part] - 40) / 70), 0, 255).astype(np.int32)
    # 가장자리 분홍 번짐 줄이기
    rr = np.where(part, np.minimum(r, g + 60), r); bb = np.where(part, np.minimum(b, g + 70), b)
    # 덩어리 나누기: 큰 덩어리만 남기고, 오른쪽 아래 구석의 작은 덩어리(워터마크)는 지움
    solid = alpha > 40
    lab, n = ndimage.label(solid)
    if n:
        sizes = ndimage.sum(solid, lab, range(1, n + 1))
        big = sizes.max()
        H, W = solid.shape
        for i, s in enumerate(sizes, 1):
            ys, xs = np.where(lab == i)
            corner = xs.mean() > W * 0.8 and ys.mean() > H * 0.8
            if s < big * 0.003 or (corner and s < big * 0.05):
                alpha[lab == i] = 0
    out = np.dstack([rr, g, bb, alpha]).clip(0, 255).astype(np.uint8)
    im = Image.fromarray(out, 'RGBA')
    bbox = im.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
    im = im.crop(bbox)
    im.thumbnail((max_side, max_side), Image.LANCZOS)
    im.save(dst, optimize=True)
    return im.size

if __name__ == '__main__':
    print(key(sys.argv[1], sys.argv[2]))
