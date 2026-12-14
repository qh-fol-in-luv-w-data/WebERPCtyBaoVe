const stripDiacritics = (value: string): string =>
  value
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9.,\s/-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const PROVINCE_ALIASES: readonly [string, readonly string[]][] = [
  ["ho chi minh", ["tp.hcm", "tp hcm", "tphcm", "ho chi minh", "sai gon", "saigon", "hcmc"]],
  ["ha noi", ["ha noi", "hanoi", "tp hn", "hn"]],
  ["da nang", ["da nang", "danang"]],
  ["hai phong", ["hai phong", "haiphong"]],
  ["can tho", ["can tho", "cantho"]],
  ["binh duong", ["binh duong"]],
  ["dong nai", ["dong nai"]],
  ["bac ninh", ["bac ninh"]],
  ["hung yen", ["hung yen"]],
  ["hai duong", ["hai duong"]],
  ["vinh phuc", ["vinh phuc"]],
  ["quang ninh", ["quang ninh"]],
  ["thanh hoa", ["thanh hoa"]],
  ["nghe an", ["nghe an"]],
  ["hue", ["thua thien hue", "tp hue", "hue"]],
  ["khanh hoa", ["khanh hoa", "nha trang"]],
  ["long an", ["long an"]],
  ["ba ria vung tau", ["ba ria vung tau", "ba ria - vung tau", "vung tau"]],
  ["tay ninh", ["tay ninh"]],
  ["bac giang", ["bac giang"]],
  ["thai nguyen", ["thai nguyen"]],
  ["nam dinh", ["nam dinh"]],
  ["thai binh", ["thai binh"]],
  ["ninh binh", ["ninh binh"]],
  ["ha nam", ["ha nam"]],
  ["phu tho", ["phu tho"]],
  ["lam dong", ["lam dong", "da lat"]],
  ["binh thuan", ["binh thuan", "phan thiet"]],
  ["tien giang", ["tien giang", "my tho"]],
  ["ben tre", ["ben tre"]],
  ["an giang", ["an giang"]],
  ["kien giang", ["kien giang", "phu quoc", "rach gia"]],
  ["dong thap", ["dong thap"]],
  ["dak lak", ["dak lak", "buon ma thuot"]],
  ["gia lai", ["gia lai", "pleiku"]],
  ["quang nam", ["quang nam", "hoi an", "tam ky"]],
  ["quang ngai", ["quang ngai"]],
  ["binh dinh", ["binh dinh", "quy nhon"]],
  ["lao cai", ["lao cai"]],
  ["lang son", ["lang son"]],
  ["hoa binh", ["hoa binh"]],
  ["son la", ["son la"]],
  ["yen bai", ["yen bai"]],
  ["tuyen quang", ["tuyen quang"]],
  ["ha giang", ["ha giang"]],
  ["cao bang", ["cao bang"]],
  ["bac kan", ["bac kan"]],
  ["dien bien", ["dien bien"]],
  ["lai chau", ["lai chau"]],
  ["ha tinh", ["ha tinh"]],
  ["quang binh", ["quang binh"]],
  ["quang tri", ["quang tri"]],
  ["phu yen", ["phu yen"]],
  ["ninh thuan", ["ninh thuan"]],
  ["kon tum", ["kon tum"]],
  ["dak nong", ["dak nong"]],
  ["binh phuoc", ["binh phuoc"]],
  ["vinh long", ["vinh long"]],
  ["tra vinh", ["tra vinh"]],
  ["soc trang", ["soc trang"]],
  ["bac lieu", ["bac lieu"]],
  ["ca mau", ["ca mau"]],
  ["hau giang", ["hau giang"]],
];

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchProvinceInSegment(seg: string): string | null {
  for (const [canonical, aliases] of PROVINCE_ALIASES) {
    for (const alias of aliases) {
      const re = new RegExp(`(?:^|[\\s,./-])${escapeRegex(alias)}(?:$|[\\s,./-])`);
      if (re.test(seg)) return canonical;
    }
  }
  return null;
}

export function extractProvince(address?: string | null): string | null {
  if (!address) return null;
  const norm = stripDiacritics(address);
  if (!norm) return null;
  const parts = norm.split(",").map((p) => p.trim()).filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i--) {
    const matched = matchProvinceInSegment(parts[i]!);
    if (matched) return matched;
  }
  return matchProvinceInSegment(norm);
}

function cleanDistrictSegment(segment: string): string | null {
  let clean = segment.trim();
  if (!clean) return null;
  if (/^quan\s+\d+$/.test(clean)) return clean;
  clean = clean
    .replace(/^(thanh pho|tp\.?|thi xa|tx\.?|huyen|quan|q\.?)\s+/i, "")
    .trim();
  return clean || null;
}

export function extractDistrict(address?: string | null): string | null {
  if (!address) return null;
  const norm = stripDiacritics(address);
  if (!norm) return null;
  const parts = norm.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return null;

  let provIdx = -1;
  for (let i = parts.length - 1; i >= 0; i--) {
    if (matchProvinceInSegment(parts[i]!)) {
      provIdx = i;
      break;
    }
  }
  if (provIdx <= 0) return null;
  return cleanDistrictSegment(parts[provIdx - 1]!);
}

export interface GeoAffinity {
  compatible: boolean;
  score: 0 | 1 | 2;
  label: string | null;
}

export function geoAffinity(employeeAddress?: string | null, siteAddress?: string | null): GeoAffinity {
  const empProv = extractProvince(employeeAddress);
  const siteProv = extractProvince(siteAddress);
  if (empProv && siteProv && empProv !== siteProv) {
    return { compatible: false, score: 0, label: "Khác tỉnh/TP" };
  }
  if (empProv && siteProv && empProv === siteProv) {
    const empDist = extractDistrict(employeeAddress);
    const siteDist = extractDistrict(siteAddress);
    if (empDist && siteDist && empDist === siteDist) {
      return { compatible: true, score: 2, label: "Cùng quận/huyện" };
    }
    return { compatible: true, score: 1, label: "Cùng tỉnh/TP" };
  }
  return { compatible: true, score: 0, label: null };
}
