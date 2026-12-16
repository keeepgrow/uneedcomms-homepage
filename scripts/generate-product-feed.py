"""ChatGPT 상품 피드(Product Feed) 생성 스크립트.

결과물: public/feed/products.jsonl → https://www.uneedcomms.com/feed/products.jsonl
스펙: https://developers.openai.com/commerce/specs/file-upload/products

- 킵그로우: 스토어 공개 API와 상품 페이지에서 판매 중인 상품·요금제·요금제별 기능을 읽어 자동으로 만든다.
- DecaGEO·ModoAI·Mesion: 아래 STATIC_ROWS에 손으로 적는다. 가격이 바뀌면 여기만 고친다.
- 공개 가격이 없는 상품(DecaGEO Enterprise, Mesion)은 피드에 넣지 않는다. price는 필수 필드라 Business Hub 검증에서 거부된다(2026-12-16 확인).

실행: python3 -I scripts/generate-product-feed.py
의존성: 파이썬 표준 라이브러리만 사용.
"""
import gzip
import html
import json
import re
import shutil
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "feed" / "products.jsonl"
# Business Hub 등록용. 압축하지 않은 .jsonl은 받지 않으므로 같은 내용을 gzip으로 압축해 함께 만든다.
OUT_GZ = OUT.with_name(OUT.name + ".gz")
SITE = "https://www.uneedcomms.com"
# 이동 페이지 폴더. Business Hub는 프로필에 인증된 도메인(uneedcomms.com)의 상품 주소만 받는다.
# 실제 상품 페이지는 다른 도메인에 있으므로, 상품 주소마다 /go/<이름>/ 정적 페이지를 만들어 그쪽으로 넘긴다.
GO_DIR = ROOT / "public" / "go"
UA = {"User-Agent": "Mozilla/5.0 (uneedcomms-product-feed)"}

COMMON = {
    "seller_name": "UNEEDCOMMS",
    "seller_url": f"{SITE}/",
    "availability": "in_stock",
    "condition": "new",
    "product_category": "Software > Business & Productivity Software",
    "target_countries": ["US"],  # 일반 업로드는 이 값과 관계없이 US로 처리된다(스펙)
    "store_country": "US",
    "is_eligible_search": True,
}

# ── 킵그로우 ─────────────────────────────────────────────
KG_CATEGORIES = (64, 65, 66, 68)
KG_FALLBACK_IMAGE = "https://storage.keepgrow.com/admin/keepgrow_og_image.png"
KG_POLICY = {
    "seller_privacy_policy": "https://app.keepgrow.com/posts/detail/622",
    "seller_tos": "https://app.keepgrow.com/posts/detail/561",
}
CHANNEL = {
    "CAFE24": "카페24",
    "IMWEB": "아임웹",
    "MAKESHOP": "메이크샵",
    "GODOMALL": "고도몰",
    "NAVER": "네이버 스마트스토어",
}
KG_ABOUT = "킵그로우(KeepGrow)는 유니드컴즈가 운영하는 이커머스 AI 마케팅 솔루션입니다."

# 상품군별 보충 설명. 출처를 함께 적는다.
KG_EXTRA = {
    # 1초 회원가입: 카페24 앱스토어 표기 수치는 나무위키 '킵그로우 파트너스' 문서(2026-05-15 수정본, 2026년 5월 기준) 인용
    # '1초 회원가입™'은 유니드컴즈 고유 상표이자 원조 서비스임을 드러낸다(2026-12-16 대표 지시).
    "KAKAO_SYNC": (
        "1초 회원가입™은 유니드컴즈가 처음 만들어 이름 붙인 킵그로우 고유의 간편 회원가입 서비스입니다. "
        "카카오싱크를 기반으로, 쇼핑몰 방문자가 아이디·비밀번호를 만들지 않고 "
        "카카오 계정으로 바로 가입하고, 배송에 필요한 정보까지 한 번에 채워 첫 구매로 이어지게 합니다. "
        "가입과 동시에 쇼핑몰의 카카오톡 채널 친구를 확보해 이후 마케팅 자산으로 쓸 수 있습니다. "
        "카페24 앱스토어 간편가입 부문 1위, 누적 도입 13,856곳 이상, 별점 5.0·리뷰 700개 이상으로 "
        "표기되어 있습니다(2026년 5월 기준)."
    ),
    "EASY_COUPON": (
        "상품 가격 바로 아래에 쿠폰을 적용한 예상 최저가를 보여 주고, 쿠폰 만료·오픈 알림과 "
        "시간 한정 쿠폰 자동 발급으로 고객이 쿠폰을 찾고 계산하다 이탈하지 않게 돕습니다."
    ),
    "KAKAO_AD_MESSAGE_CAROUSEL": (
        "조건에 맞는 쇼핑몰 회원에게 카카오 캐러셀형 광고 메시지를 자동으로 보내는 마케팅 자동화 상품입니다. "
        "요금제는 한 달 동안 메시지를 받는 대상 고객 수로 나뉩니다."
    ),
}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20) as r:
        return r.read().decode("utf-8", "ignore")


def store_products():
    seen = {}
    for c in KG_CATEGORIES:
        data = json.loads(get(f"https://gateway.keepgrow.com/app/api/products/category/{c}"))
        for p in data["data"]:
            if p.get("status") == "active":
                seen[p["productIdx"]] = p
    return [seen[k] for k in sorted(seen)]


def page_product(idx):
    page = get(f"https://app.keepgrow.com/products/process-templates/{idx}")
    nd = json.loads(re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', page, re.S).group(1))
    for q in nd["props"]["pageProps"]["dehydratedState"]["queries"]:
        if q["queryKey"][0] == "product":
            return q["state"]["data"]["data"]
    raise RuntimeError(f"상품 데이터 없음: {idx}")


def plans_of(product):
    """상품 페이지에 실제로 노출되는 유료 요금제(가격 낮은 순)."""
    uniq = {}
    for p in product.get("productPlans") or []:
        if p.get("totalPrice", 0) > 0:
            uniq.setdefault(p["planCode"], p)
    return sorted(uniq.values(), key=lambda p: p["totalPrice"])


def plan_features(plan):
    """요금제 비교표 항목을 '포함/미포함/조건' 문장으로 만든다."""
    yes, no, cond = [], [], []
    seen = set()
    for r in plan.get("productPlanRules") or []:
        if not r.get("displayFlag"):
            continue
        name, val = r["jobName"].strip(), (r.get("ruleExpression") or "").strip()
        if not val:
            continue
        if name in seen and val not in ("지원", "미지원"):
            cond[-1] = f"{cond[-1]} ~ {val}" if cond else f"{name} {val}"
            continue
        seen.add(name)
        if val == "지원":
            yes.append(name)
        elif val == "미지원":
            no.append(name)
        else:
            cond.append(f"{name} {val}")
    parts = []
    if cond:
        parts.append("조건: " + ", ".join(cond))
    if yes:
        parts.append("포함: " + ", ".join(yes))
    if no:
        parts.append("미포함: " + ", ".join(no))
    return " / ".join(parts)


IMG_RE = r"https://storage\.keepgrow\.com/admin/\d+\.(?:png|jpe?g)"


def detail_images(product):
    imgs = []
    for field in ("productDetail", "productDetailMobile"):
        for m in re.findall(IMG_RE, product.get(field) or ""):
            if m not in imgs:
                imgs.append(m)
    return imgs


def image_size(url):
    """PNG·JPEG 헤더에서 (가로, 세로)를 읽는다. 실패하면 None."""
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20) as r:
            b = r.read()
    except Exception:
        return None
    if b[:8] == b"\x89PNG\r\n\x1a\n":
        return int.from_bytes(b[16:20], "big"), int.from_bytes(b[20:24], "big")
    i = 2
    while b[:2] == b"\xff\xd8" and i < len(b) - 9:
        if b[i] != 0xFF:
            i += 1
            continue
        marker, seg = b[i + 1], int.from_bytes(b[i + 2:i + 4], "big")
        if marker in (0xC0, 0xC1, 0xC2):
            return int.from_bytes(b[i + 7:i + 9], "big"), int.from_bytes(b[i + 5:i + 7], "big")
        i += 2 + seg
    return None


def usable(url):
    """대표 이미지로 쓸 만한지(가로 600px 이상, 세로/가로 0.4~1.6)."""
    s = image_size(url)
    return bool(s) and s[0] >= 600 and 0.4 <= s[1] / s[0] <= 1.6


def pick_images(products):
    """상품마다 다른 상품과 겹치지 않고 크기·비율이 맞는 첫 상세 이미지(공통 배너 제외)."""
    count = {}
    for imgs in products.values():
        for i in set(imgs):
            count[i] = count.get(i, 0) + 1
    picked = {}
    for idx, imgs in products.items():
        own = [i for i in imgs if count[i] == 1]
        shared = [i for i in imgs if count[i] > 1]
        picked[idx] = next((i for i in own + shared if usable(i)), KG_FALLBACK_IMAGE)
    return picked


def clean(text):
    return re.sub(r"\s+", " ", html.unescape(text or "")).strip()


def keepgrow_rows():
    rows = []
    items = [(sp, page_product(sp["productIdx"])) for sp in store_products()]
    images = pick_images({sp["productIdx"]: detail_images(prod) for sp, prod in items})
    for sp, prod in items:
        idx = sp["productIdx"]
        plans = plans_of(prod)
        if not plans:
            continue
        channel_key = next(iter(json.loads(sp.get("productRedirectUrl") or "{}")), "")
        channel = CHANNEL.get(channel_key, channel_key)
        name = clean(sp["productTitle"])
        lead = clean(sp.get("productDescription") or prod.get("productDescription"))
        extra = KG_EXTRA.get(sp.get("touchpoint"), "")
        variants = len(plans) > 1
        for plan in plans:
            pname, total, supply = plan["planName"], plan["totalPrice"], plan["planPrice"]
            features = plan_features(plan)
            popular = clean(plan.get("popularComment"))
            desc = [
                lead,
                extra,
                f"{channel} 쇼핑몰 운영자용 월 구독 서비스입니다.",
                f"{pname} 요금제 — {features}." if features else f"{pname} 요금제.",
                f"요금: 월 {total:,}원(부가세 포함, 공급가 {supply:,}원), 매월 자동 결제."
                + (f" ({popular})" if variants and popular and popular.lower() != pname.lower() else ""),
                f"요금제 구성: " + ", ".join(f"{p['planName']} 월 {p['totalPrice']:,}원" for p in plans) + "."
                if variants else "",
                KG_ABOUT,
            ]
            row = {
                "item_id": f"keepgrow-{idx}-{plan['planCode'].lower()}",
                "title": f"킵그로우 {name} – {pname} 요금제 (월 구독)",
                "description": " ".join(d for d in desc if d),
                "url": f"https://app.keepgrow.com/products/process-templates/{idx}",
                "brand": "KeepGrow",
                "image_url": images[idx],
                "price": f"{total} KRW",
                **KG_POLICY,
            }
            if variants:
                row.update(group_id=f"keepgrow-{idx}", listing_has_variations=True, variant_dict={"plan": pname})
            rows.append(row)
    return rows


# ── DecaGEO · ModoAI · Mesion (수동 관리) ─────────────────
DECA_POLICY = {
    "seller_privacy_policy": "https://decageo.ai/privacypolicy",
    "seller_tos": "https://decageo.ai/termsandcondition",
}
DECA_ABOUT = (
    "DecaGEO isn't a rank checker. It's the benchmark for how AI recommends brands. Every week, it shows, "
    "without bias, which brands AI models like ChatGPT, Gemini, and Perplexity recommend and cite, and why. "
    "See where you stand against competitors, and find your next move."
)
DECA_COMMON = {
    "group_id": "decageo",
    "listing_has_variations": True,
    "url": "https://decageo.ai/pricing",
    "brand": "DecaGEO",
    "image_url": f"{SITE}/feed/images/decageo.png",
    **DECA_POLICY,
}

# 공개 가격이 없는 DecaGEO Enterprise·Mesion은 넣지 않는다(price 필수). 가격이 공개되면 여기에 행을 추가한다.
STATIC_ROWS = [
    {
        **DECA_COMMON,
        "item_id": "decageo-free",
        "variant_dict": {"plan": "Free"},
        "title": "DecaGEO Free – AI Visibility Tracking",
        "description": f"{DECA_ABOUT} Free plan: start tracking your brand's AI visibility at no cost. "
        "Plan limits are listed on the DecaGEO pricing page.",
        "price": "0.00 USD",  # 공개 가격 그대로. 스펙은 양수 가격을 요구하므로 거부될 수 있다
    },
    {
        **DECA_COMMON,
        "item_id": "decageo-pro-monthly",
        "variant_dict": {"plan": "Pro"},
        "title": "DecaGEO Pro – AI Visibility Tracking (Monthly)",
        "description": f"{DECA_ABOUT} Pro adds full chart history, citation coverage, GEO Patterns, an Action Plan, "
        "unlimited tracking, and PDF and CSV export. $49 per month, billed monthly.",
        "price": "49.00 USD",
    },
    {
        "item_id": "modoai-starter-monthly",
        "title": "ModoAI Starter – AI Creative Team for Product Photos (Monthly)",
        "description": (
            "ModoAI isn't an image generator. It's an AI creative team that owns your sales performance. "
            "Zero prompting. Zero editing. It reads your brand from your store URL, category, and product photos, "
            "decides what to make and why, and turns your brand's taste into sales-ready product shots. "
            "Starter: 300 credits every month (1 credit = 1 finished image), the first edit of each image is free, "
            "and extra credits can be topped up when you run out. One plan, $75 per month plus VAT, cancel anytime. "
            "Commercial use of generated images is allowed, and uploads are not used to train AI models."
        ),
        "url": "https://modoai.io/",
        "brand": "ModoAI",
        "image_url": "https://modoai.io/meta/og-image-260820-ko.jpg",
        "price": "75.00 USD",
    },
]


# '1초 회원가입'은 제목·설명 어디에 나오든 상표 표기(™)를 붙인다. 스토어 상품명의 "[카페24]" 같은 채널 표기 앞은 한 칸 띄운다.
TM_PATTERN = re.compile(r"1초\s*회원가입™?(\s*\[)?")


def with_tm(text):
    return TM_PATTERN.sub(lambda m: "1초 회원가입™" + (" [" if m.group(1) else ""), text)


def finalize(row):
    row = {**COMMON, **row}
    for key in ("title", "description"):
        if key in row:
            row[key] = with_tm(row[key])
    return row


# 이동 페이지 이름(주소에 그대로 드러난다). 영문 소문자·숫자·하이픈만 쓴다.
# 한 번 정한 이름은 바꾸지 않는다(피드 스펙: 상품 주소는 안정적으로 유지). 상품명이 바뀌어도 그대로 둔다.
# 킵그로우는 스토어 상품 번호 → 이름. 여기에 없는 새 상품은 keepgrow-<번호>로 만들어지고 실행 시 알림이 뜬다.
KG_GO_SLUGS = {
    71: "keepgrow-1-second-signup-cafe24",
    81: "keepgrow-1-second-signup-makeshop",
    101: "keepgrow-1-second-signup-imweb",
    420: "keepgrow-1-second-signup-godomall",
    431: "keepgrow-1-second-coupon",
    127: "keepgrow-first-purchase-marketing-day-1",
    128: "keepgrow-first-purchase-marketing-day-3",
    129: "keepgrow-first-purchase-marketing-day-6",
    130: "keepgrow-first-purchase-marketing-day-9",
    131: "keepgrow-first-purchase-marketing-custom",
    132: "keepgrow-repurchase-marketing-custom",
    133: "keepgrow-revisit-marketing-custom",
    134: "keepgrow-birthday-marketing-custom",
    135: "keepgrow-signup-anniversary-marketing",
    183: "keepgrow-cart-recovery-marketing-custom",
    245: "keepgrow-instagram-product-ai-manager",
    318: "keepgrow-naver-shopping-search-ads-ai-manager",
    327: "keepgrow-instagram-content-ai-manager",
    338: "keepgrow-meta-conversion-tracking-ai-manager",
    407: "keepgrow-naver-review-ai-manager",
    408: "keepgrow-instagram-post-ai-manager",
}
STATIC_GO_SLUGS = {
    "https://decageo.ai/pricing": "decageo-ai-visibility-tracking",
    "https://modoai.io/": "modoai-ai-product-photos",
}
UNNAMED = []  # 이름을 아직 정하지 않은 킵그로우 상품 번호


def go_slug(url):
    """실제 상품 주소 → 이동 페이지 이름."""
    m = re.fullmatch(r"https://app\.keepgrow\.com/products/process-templates/(\d+)", url)
    if m:
        idx = int(m.group(1))
        if idx not in KG_GO_SLUGS and idx not in UNNAMED:
            UNNAMED.append(idx)
        return KG_GO_SLUGS.get(idx, f"keepgrow-{idx}")
    if url in STATIC_GO_SLUGS:
        return STATIC_GO_SLUGS[url]
    raise ValueError(f"이동 페이지 이름 규칙이 없는 주소: {url}")


GO_PAGE = """<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<title>{title}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="canonical" href="{target}">
<meta http-equiv="refresh" content="0; url={target}">
<script>location.replace({target_js});</script>
</head>
<body>
<p><a href="{target}">{title}</a></p>
</body>
</html>
"""


def write_go_pages(rows):
    """행의 url을 이동 페이지 주소로 바꾸고, 이동 페이지(정적 HTML)를 새로 만든다.

    GitHub Pages는 서버 리다이렉트(301)를 지원하지 않아 meta refresh와 스크립트로 넘긴다.
    """
    if GO_DIR.exists():
        shutil.rmtree(GO_DIR)  # 판매가 끝난 상품의 페이지가 남지 않게 매번 새로 만든다
    targets = {}
    for row in rows:
        target = row["url"]
        slug = go_slug(target)
        if slug not in targets:
            targets[slug] = target
            page = GO_DIR / slug / "index.html"
            page.parent.mkdir(parents=True)
            page.write_text(
                GO_PAGE.format(
                    lang="ko" if "keepgrow" in slug else "en",
                    title=html.escape(row["title"]),
                    target=html.escape(target, quote=True),
                    target_js=json.dumps(target).replace("<", "\\u003c"),
                ),
                encoding="utf-8",
            )
        assert targets[slug] == target, f"이동 페이지 이름 충돌: {slug}"
        row["url"] = f"{SITE}/go/{slug}/"
    assert all(re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", slug) for slug in targets), "이동 페이지 이름 형식 오류"
    if UNNAMED:
        print(f"알림: 이름 없는 킵그로우 상품 {UNNAMED} → keepgrow-<번호>로 만들었다. KG_GO_SLUGS에 이름을 추가한다.")
    return len(targets)


def main():
    rows = [finalize(r) for r in keepgrow_rows()] + [finalize(r) for r in STATIC_ROWS]
    go_count = write_go_pages(rows)
    ids = [r["item_id"] for r in rows]
    assert len(ids) == len(set(ids)), "item_id 중복"
    OUT.parent.mkdir(parents=True, exist_ok=True)
    data = "".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows).encode("utf-8")
    OUT.write_bytes(data)
    # mtime=0: 내용이 같으면 압축 파일도 같은 바이트가 되어 git에 불필요한 변경이 생기지 않는다.
    OUT_GZ.write_bytes(gzip.compress(data, compresslevel=9, mtime=0))
    assert all(r.get("price") for r in rows), "price 없는 행이 있다(필수 필드)"
    print(f"{len(rows)}행 저장: {OUT.relative_to(ROOT)}, {OUT_GZ.relative_to(ROOT)} / 이동 페이지 {go_count}개: {GO_DIR.relative_to(ROOT)}/")


if __name__ == "__main__":
    main()
