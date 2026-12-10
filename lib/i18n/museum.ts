/** Every string of the +1 museum pages, in English and Vietnamese (2026-12-10).
 *  /museum and /vi/museum render the same components with one of these. The Vietnamese is a
 *  first translation, accepted without a native review and meant to be improved: edit it
 *  here, and the list for reviewers (docs/museum-vi.md) is regenerated from this file and
 *  Sanity by `npm run museum-vi-doc`.
 *
 *  House style in both languages: lowercase (MoT+++ and the other names in
 *  lib/i18n/protectedNames.ts exactly as written), full Vietnamese diacritics.
 *  Placeholders like {n} are filled by fmt() (lib/i18n/fmt.ts).
 *
 *  Plain data, no functions: the client islands get the parts they need as props. */

import type { Locale } from './locale';

export type ManifestoSection = { label: string; paras: string[] };

export type MuseumStrings = {
  meta: { title: string; desc: string; twitterTitle: string };
  lang: { switchLabel: string; offer: string; offerYes: string; offerNo: string };
  /** "{n} placements since {y}" */
  status: { placements: string; placement: string; since: string; none: string; onView: string; noneOnView: string };
  legend: { sites: string; past: string };
  panel: {
    aria: string; sitesGroup: string; placementsGroup: string; byAppointment: string;
    siteRowAria: string; placementRowAria: string; more: string;
    grabMore: string; grabAll: string; grabLower: string; tabShow: string; tabHide: string;
  };
  cue: string;
  archive: {
    concept: string; hostLink: string; heading: string; no: string; map: string; mapAria: string;
    asList: string; asGrid: string; listView: string; gridView: string; photosAria: string; photoAria: string;
  };
  prose: { heading: string; intro: string[]; origin: string; manifestoTitle: string; read: string; close: string; manifestoLead: string[]; manifesto: ManifestoSection[]; manifestoEnd: string[]; contact: string };
  host: { aria: string; line: string; cta: string };
  map: MapStrings;
  viewer: ViewerStrings;
  place: PlaceStrings;
  prosePart: { more: string; less: string };
  correction: CorrectionStrings;
};

/** The map island's strings (components/MuseumMap.tsx) */
export type MapStrings = {
  region: string; controls: string; zoomIn: string; zoomOut: string; all: string; allAria: string;
  full: string; leaveFull: string; ctrlZoom: string; cmdZoom: string; twoFingers: string;
  failed: string; close: string;
  style: string; satellite: string; street: string;
  siteKind: string; byAppointmentOnly: string; byAppointment: string; book: string; view: string; no: string;
  photosOf: string; siteLabel: string; placementLabel: string;
  /** the page a placement card links to: "/museum/" or "/vi/museum/" */
  base: string;
};

/** the shared viewer (components/media/gallery.ts) */
export type ViewerStrings = {
  close: string; zoom: string; prev: string; next: string; share: string; shareAria: string;
  copied: string; error: string; photo: string;
};

export type PlaceStrings = {
  back: string; no: string; artist: string; artists: string; medium: string; year: string; lender: string;
  host: string; where: string; onView: string; now: string; onMap: string;
  photos: string; morePhotos: string; event: string; events: string; sameSite: string; nav: string;
  heroAria: string; gridAria: string; play: string; view: string; video: string;
};

export type CorrectionStrings = {
  open: string; title: string; thanks: string; who: string; me: string; involved: string; visitor: string;
  name: string; email: string; change: string; links: string; send: string; sending: string;
  attach: string; needWho: string; needChange: string; failed: string;
};

const en: MuseumStrings = {
  meta: {
    title: '+1 museum by any other name | contemporary art museum, ho chi minh city',
    desc: 'An art museum without walls in Ho Chi Minh City. Since 2017, MoT+++ has placed one work at a time in a host’s space: a café window, a flower shop, a street, a broken elevator. The archive of every placement, with photographs and a map.',
    twitterTitle: '+1 museum by any other name',
  },
  lang: { switchLabel: 'language', offer: 'xem bằng tiếng việt?', offerYes: 'có', offerNo: 'không' },
  status: { placements: '{n} placements', placement: '{n} placement', since: '{s} since {y}', none: 'no placements yet', onView: '{n} on view now', noneOnView: 'none on view now' },
  legend: { sites: 'MoT+++ sites, by appointment', past: 'past placements' },
  panel: {
    aria: 'MoT+++ sites and +1 museum placements', sitesGroup: 'MoT+++ sites', placementsGroup: 'placements · {n}', byAppointment: 'by appointment',
    siteRowAria: '{name}, {where}, by appointment: show on the map', placementRowAria: 'no. {no}, {title}, {artist}, {dates}: show on the map',
    more: 'the full archive, concept and manifesto ↓',
    grabMore: 'show more of the list', grabAll: 'show the whole list', grabLower: 'lower the list', tabShow: 'show the list', tabHide: 'hide the list',
  },
  cue: 'scroll for the archive',
  archive: {
    concept: 'hosting one work, in one place anywhere in the world.', hostLink: 'host the next one', heading: 'placements · {n}',
    no: 'no. {n}', map: 'map', mapAria: 'show no. {n} on the map',
    asList: 'show as a list', asGrid: 'show as a grid', listView: 'list view', gridView: 'grid view',
    photosAria: 'view {n} photos of {title}', photoAria: 'view 1 photo of {title}',
  },
  prose: {
    heading: '+1 museum by any other name',
    intro: [
      '+1 museum by any other name is a decentralized collection sited across the city, in private homes, businesses, studios, and public spaces. the works are real, documented, and curated. what is unconventional is where they live and what it takes to see them. each work has its own location, its own host, and its own conditions of access: some are freely visible, others require a phone call, an introduction, a time of day. the platform maps all of this and tells you what you need to know to get there.',
      'navigating the collection means navigating the world. someone might plan an afternoon across several works in different neighborhoods, or discover a piece while already somewhere else entirely. the map is the floor plan. the city is the building.',
      'works enter the collection through artists, through collectors who open their spaces, and through the a.Farm residency program. the collection grows as the network does.',
    ],
    origin: 'it began in september 2017, when MoT+++ founder cam xanh placed a single, closed matchbox at an unmarked spot in the former việt hương factory in district 12. the factory, one of vietnam\'s biggest exporters of scents and flavors, became the a.Farm residency the following year. that matchbox marked the beginning of the museum.',
    manifestoTitle: 'a manifesto for virgin lands',
    read: 'read the manifesto',
    close: 'close the manifesto',
    manifestoLead: [
      'ho chi minh city has no contemporary art museum.',
      'this is not a failure. it is not a missing building. it is not a gap on a cultural map waiting to be filled by a foreign foundation or a state-approved monument.',
      'it is virgin land.',
      'untouched by the monumental classical model. unburdened by legacy. uncaptured by the corruption of power, the domination of ownership, the agenda of any flag or party. what grows here will not be a copy of the white cube. it will be something else entirely.',
      '+1 museum by any other name is that something.',
    ],
    manifesto: [
      { label: 'i. the museum without walls', paras: [
        'there is no building. instead, +1 is a decentralized collection sited across the city: in private homes, businesses, studios, and public spaces. the works are real. they are documented. they are curated. what is unconventional is where they live and what it takes to see them.',
        'each work has its own location, its own host, its own conditions of access. some are freely visible. others require a phone call, an introduction, a time of day. one piece can only be seen at dawn. another only during rain.',
        'navigating the collection means navigating the world. someone plans an afternoon across five works in three neighborhoods. someone else discovers a piece while already somewhere else entirely. the map is the floor plan. the city is the building.',
        'there is no central lobby, no admissions desk, no gift shop, no board of directors to be captured by developers. +1 cannot be closed. it cannot be captured. it has no single point of control.',
        'works enter the collection through artists, through collectors who open their spaces, and through the a.Farm residency program. the collection grows as the network does.',
      ] },
      { label: 'ii. the unheld exhibition', paras: [
        '+1 also makes room for the unheld exhibition: art that appears where attention lands. a drawing on a steamed window. a melody hummed into a busy market and never repeated. a sentence scratched into wet cement and gone by morning. these are not works in the institutional sense. they have no permanent form. they arise, they meet a witness, they dissolve.',
        'art as event, not object. as gift, not commodity. as breath, not property.',
        'no one can sell the result. if a political party claims it, it becomes propaganda. if a corporation buys the residue, it becomes a product. if an artist insists on credit or control, the work collapses into ego. art survives only in the absence of domination.',
        'you cannot build this concept. building implies control. the only way to give rise to art itself is to stop trying to give rise to it. to make, to vanish, to let the making stand alone. +1 holds space for that vanishing.',
      ] },
      { label: 'iii. the virgin lands', paras: [
        'there are cities across the world with no contemporary art museum. ho chi minh city. phnom penh. yangon. dhaka. addis ababa. karachi. lagos. they are already cultural producers, just without the monumental container.',
        'each is virgin land. each can invent its own logic from the ground up, with one shared principle: innovation over monument.',
        'monument: permanent, heavy, expensive, exclusive, static.\ninnovation: temporary, light, low-cost, porous, adaptive.',
        '+1 expands through a simple protocol. survey the territory first: map what already exists, artist-run spaces, cafe galleries, studio open days, street interventions. the map is the gift back to the city. then introduce the lightest possible structure, not a building, not a foundation, but a protocol: any space can host art for any duration, any person can be a host, no permanent accession, no ownership. connect virgin lands to each other.',
        'a residency sends an artist from ho chi minh city to lagos, not to a studio but to live in someone\'s home and leave a work in a local market. a traveling library of manifestos: each city writes its own, passes it on.',
        'the museum exists as a time-based event, present for three months in any fixed form, then gone. then reappearing somewhere else. no permanent address. you have to follow it.',
        'every six months, one question: do we still need to exist? if yes, it reinvents. if no, it dissolves. no legacy. no endowment. no ego.',
      ] },
      { label: 'iv. why start here. why start now.', paras: [
        'ho chi minh city has no contemporary art museum. that absence is not a problem to solve. it is a platform to build from.',
        'the monumental classical concept is exhausted. it produces debt, exclusion, spectacle, and corruption. the virgin lands can leapfrog it entirely, just as mobile phones leapfrogged landlines.',
        'you do not need a building to have a museum. you do not need a collection to have art. you do not need permission to show a work.',
        'one host, one work, one visitor at a time. then another. then another.\nthe map grows. the city becomes the building. the world becomes the collection.\nno walls. no owners. no domination. only art, rising where it is needed most.',
      ] },
      { label: 'v. the name', paras: [
        '+1 museum by any other name.',
        'the “+1” is an invitation. you are always the next guest, the next host, the next work. the museum grows by one every time someone participates.',
        '“by any other name” means it refuses to be a brand. call it what you want. it has no trademark, no logo, no director to interview.',
        'it is simply what happens when people in a city without a contemporary art museum decide to show art outside the monument.',
      ] },
    ],
    manifestoEnd: ['you are already part of it. no application. no fee. no permission.'],
    contact: 'get in touch at {email}.',
  },
  host: { aria: 'host the next one', line: 'host the next one: one work, in your space, anywhere in the world.', cta: 'inquire about hosting' },
  map: {
    region: 'map of the +1 museum placements and MoT+++ sites', controls: 'map controls', zoomIn: 'zoom in', zoomOut: 'zoom out',
    all: 'all', allAria: 'show everything on the map', full: 'full screen', leaveFull: 'leave full screen',
    ctrlZoom: 'use ctrl + scroll to zoom the map', cmdZoom: 'use ⌘ + scroll to zoom the map', twoFingers: 'use two fingers to move the map',
    failed: 'the map could not load. everything on it is listed here and below.', close: 'close',
    style: 'map view', satellite: 'satellite', street: 'map',
    siteKind: 'MoT+++ site', byAppointmentOnly: 'by appointment only', byAppointment: 'by appointment', book: 'book a visit', view: 'view placement →', no: 'no. {n}',
    photosOf: 'view the photos of {name}', siteLabel: '{name}, MoT+++ site, {where}, by appointment', placementLabel: 'no. {no}, {title}, {artist}',
    base: '/museum/',
  },
  viewer: { close: 'close', zoom: 'zoom', prev: 'previous', next: 'next', share: 'share', shareAria: 'share this image', copied: 'link copied', error: 'this image could not be loaded', photo: 'photo: {name}' },
  place: {
    back: '← +1 museum', no: 'no.', artist: 'artist', artists: 'artists', medium: 'medium', year: 'year', lender: 'on loan from',
    host: 'host', where: 'where', onView: 'on view', now: ' (now)', onMap: '{place} on a map',
    photos: 'photos · {n}', morePhotos: 'more photos · {n}', event: 'the event', events: 'events', sameSite: 'other works at this site', nav: 'placements',
    heroAria: 'view {n} images of {title}', gridAria: '{verb} {what}, {i} of {n}', play: 'play', view: 'view', video: 'video',
  },
  prosePart: { more: 'read more', less: 'read less' },
  correction: {
    open: 'something wrong or missing? suggest a correction', title: 'suggest a correction', thanks: 'thank you. we’ll look into it.',
    who: 'who you are', me: 'this is me', involved: 'I was involved', visitor: 'visitor',
    name: 'your name (optional)', email: 'email, so we can reply (optional)', change: 'what needs changing', links: 'links (optional)',
    send: 'send', sending: 'sending…', attach: 'photos and documents: send them to {email} as attachments.',
    needWho: 'please say who you are.', needChange: 'please say what needs changing.', failed: 'it could not be sent just now. please email {email}.',
  },
};

const vi: MuseumStrings = {
  meta: {
    title: '+1 museum by any other name | bảo tàng nghệ thuật đương đại, thành phố hồ chí minh',
    desc: 'Một bảo tàng nghệ thuật không tường ở Thành phố Hồ Chí Minh. Từ năm 2017, MoT+++ đặt mỗi lần một tác phẩm trong không gian của một chủ nhà: ô cửa sổ quán cà phê, một tiệm hoa, một con phố, một chiếc thang máy hỏng. Lưu trữ mọi điểm đặt, với ảnh và bản đồ.',
    twitterTitle: '+1 museum by any other name',
  },
  lang: { switchLabel: 'ngôn ngữ', offer: 'xem bằng tiếng việt?', offerYes: 'có', offerNo: 'không' },
  status: { placements: '{n} điểm đặt', placement: '{n} điểm đặt', since: '{s} từ năm {y}', none: 'chưa có điểm đặt nào', onView: '{n} đang trưng bày', noneOnView: 'hiện không có tác phẩm nào đang trưng bày' },
  legend: { sites: 'địa điểm MoT+++, theo lịch hẹn', past: 'các điểm đặt đã qua' },
  panel: {
    aria: 'các địa điểm MoT+++ và các điểm đặt của +1 museum', sitesGroup: 'địa điểm MoT+++', placementsGroup: 'điểm đặt · {n}', byAppointment: 'theo lịch hẹn',
    siteRowAria: '{name}, {where}, theo lịch hẹn: xem trên bản đồ', placementRowAria: 'số {no}, {title}, {artist}, {dates}: xem trên bản đồ',
    more: 'toàn bộ lưu trữ, ý tưởng và tuyên ngôn ↓',
    grabMore: 'xem thêm danh sách', grabAll: 'xem toàn bộ danh sách', grabLower: 'hạ danh sách xuống', tabShow: 'hiện danh sách', tabHide: 'ẩn danh sách',
  },
  cue: 'cuộn xuống để xem lưu trữ',
  archive: {
    concept: 'lưu giữ một tác phẩm, ở một nơi bất kỳ trên thế giới.', hostLink: 'đón tác phẩm tiếp theo', heading: 'điểm đặt · {n}',
    no: 'số {n}', map: 'bản đồ', mapAria: 'xem số {n} trên bản đồ',
    asList: 'xem dạng danh sách', asGrid: 'xem dạng lưới', listView: 'danh sách', gridView: 'lưới',
    photosAria: 'xem {n} ảnh của {title}', photoAria: 'xem 1 ảnh của {title}',
  },
  prose: {
    heading: '+1 museum by any other name',
    intro: [
      '+1 museum by any other name là một bộ sưu tập phi tập trung, đặt rải rác khắp thành phố: trong nhà riêng, cơ sở kinh doanh, xưởng vẽ và không gian công cộng. các tác phẩm là thật, được ghi chép và được tuyển chọn. điều khác thường là nơi chúng ở và những gì cần có để được xem chúng. mỗi tác phẩm có địa điểm riêng, chủ nhà riêng và điều kiện tiếp cận riêng: có tác phẩm ai cũng xem được, có tác phẩm cần một cuộc gọi, một lời giới thiệu, hay một thời điểm nhất định trong ngày. nền tảng này ghi tất cả lên bản đồ và cho bạn biết những gì cần biết để đến được đó.',
      'đi khắp bộ sưu tập là đi khắp thế giới. có người sẽ dành một buổi chiều đi qua nhiều tác phẩm ở nhiều khu phố, có người lại tình cờ gặp một tác phẩm khi đang ở một nơi hoàn toàn khác. bản đồ là sơ đồ mặt bằng. thành phố là tòa nhà.',
      'tác phẩm đến với bộ sưu tập qua các nghệ sĩ, qua những nhà sưu tập mở cửa không gian của mình, và qua chương trình lưu trú a.Farm. bộ sưu tập lớn lên cùng mạng lưới.',
    ],
    origin: 'mọi thứ bắt đầu vào tháng 9 năm 2017, khi cam xanh, người sáng lập MoT+++, đặt một bao diêm đóng kín tại một góc không đánh dấu trong nhà máy việt hương cũ ở quận 12. nhà máy này, một trong những nơi xuất khẩu hương liệu và hương vị lớn nhất việt nam, trở thành chương trình lưu trú a.Farm vào năm sau đó. bao diêm ấy đánh dấu sự khởi đầu của bảo tàng.',
    manifestoTitle: 'tuyên ngôn cho những vùng đất trinh nguyên',
    read: 'đọc tuyên ngôn',
    close: 'đóng tuyên ngôn',
    manifestoLead: [
      'thành phố hồ chí minh không có bảo tàng nghệ thuật đương đại.',
      'đây không phải là một thất bại. không phải là một tòa nhà còn thiếu. không phải là một khoảng trống trên bản đồ văn hóa chờ một quỹ nước ngoài hay một công trình được nhà nước phê duyệt lấp vào.',
      'đó là vùng đất trinh nguyên.',
      'chưa bị mô hình kinh điển đồ sộ chạm tới. không mang gánh nặng di sản. không bị thâu tóm bởi sự tha hóa của quyền lực, sự thống trị của quyền sở hữu, hay chương trình nghị sự của bất kỳ lá cờ hay đảng phái nào. những gì mọc lên ở đây sẽ không phải là bản sao của khối hộp trắng. nó sẽ là một điều hoàn toàn khác.',
      '+1 museum by any other name chính là điều khác ấy.',
    ],
    manifesto: [
      { label: 'i. bảo tàng không tường', paras: [
        'không có tòa nhà. thay vào đó, +1 là một bộ sưu tập phi tập trung đặt rải rác khắp thành phố: trong nhà riêng, cơ sở kinh doanh, xưởng vẽ và không gian công cộng. các tác phẩm là thật. chúng được ghi chép. chúng được tuyển chọn. điều khác thường là nơi chúng ở và những gì cần có để được xem chúng.',
        'mỗi tác phẩm có địa điểm riêng, chủ nhà riêng, điều kiện tiếp cận riêng. có tác phẩm ai cũng xem được. có tác phẩm cần một cuộc gọi, một lời giới thiệu, một thời điểm trong ngày. có tác phẩm chỉ xem được lúc bình minh. có tác phẩm chỉ xem được khi trời mưa.',
        'đi khắp bộ sưu tập là đi khắp thế giới. có người dành một buổi chiều đi qua năm tác phẩm ở ba khu phố. có người tình cờ gặp một tác phẩm khi đang ở một nơi hoàn toàn khác. bản đồ là sơ đồ mặt bằng. thành phố là tòa nhà.',
        'không có sảnh chính, không có quầy bán vé, không có cửa hàng lưu niệm, không có hội đồng quản trị để giới đầu tư bất động sản thâu tóm. +1 không thể bị đóng cửa. không thể bị chiếm đoạt. không có một điểm kiểm soát duy nhất nào.',
        'tác phẩm đến với bộ sưu tập qua các nghệ sĩ, qua những nhà sưu tập mở cửa không gian của mình, và qua chương trình lưu trú a.Farm. bộ sưu tập lớn lên cùng mạng lưới.',
      ] },
      { label: 'ii. cuộc triển lãm không ai nắm giữ', paras: [
        '+1 cũng dành chỗ cho cuộc triển lãm không ai nắm giữ: nghệ thuật xuất hiện nơi sự chú ý dừng lại. một hình vẽ trên ô kính mờ hơi nước. một giai điệu ngân nga giữa khu chợ đông đúc và không bao giờ lặp lại. một câu viết lên xi măng ướt và biến mất trước sáng hôm sau. đó không phải là tác phẩm theo nghĩa thể chế. chúng không có hình thức cố định. chúng khởi lên, gặp một người chứng kiến, rồi tan biến.',
        'nghệ thuật như một sự kiện, không phải đồ vật. như một món quà, không phải hàng hóa. như hơi thở, không phải tài sản.',
        'không ai có thể bán kết quả. nếu một đảng phái chính trị nhận nó là của mình, nó thành tuyên truyền. nếu một tập đoàn mua lại phần còn sót, nó thành sản phẩm. nếu một nghệ sĩ khăng khăng đòi danh nghĩa hay quyền kiểm soát, tác phẩm sụp vào bản ngã. nghệ thuật chỉ sống sót khi vắng bóng sự thống trị.',
        'bạn không thể xây dựng ý niệm này. xây dựng đã hàm ý kiểm soát. cách duy nhất để nghệ thuật tự khởi lên là thôi cố làm cho nó khởi lên. làm ra, rồi biến mất, để việc làm ra tự đứng một mình. +1 giữ chỗ cho sự biến mất ấy.',
      ] },
      { label: 'iii. những vùng đất trinh nguyên', paras: [
        'có những thành phố trên khắp thế giới không có bảo tàng nghệ thuật đương đại. thành phố hồ chí minh. phnôm pênh. yangon. dhaka. addis ababa. karachi. lagos. họ vốn đã là những nơi sản sinh văn hóa, chỉ là không có chiếc vỏ đồ sộ.',
        'mỗi nơi là một vùng đất trinh nguyên. mỗi nơi có thể tự nghĩ ra logic của riêng mình từ con số không, với một nguyên tắc chung: đổi mới hơn tượng đài.',
        'tượng đài: vĩnh cửu, nặng nề, tốn kém, loại trừ, tĩnh tại.\nđổi mới: tạm thời, nhẹ nhàng, chi phí thấp, rộng mở, thích ứng.',
        '+1 mở rộng qua một giao thức đơn giản. trước hết, khảo sát vùng đất: lập bản đồ những gì đã có, các không gian do nghệ sĩ tự vận hành, quán cà phê kiêm phòng trưng bày, ngày mở cửa xưởng vẽ, các can thiệp đường phố. bản đồ là món quà trả lại cho thành phố. rồi đưa vào một cấu trúc nhẹ nhất có thể, không phải tòa nhà, không phải quỹ, mà là một giao thức: bất kỳ không gian nào cũng có thể đón nghệ thuật trong bất kỳ khoảng thời gian nào, bất kỳ ai cũng có thể làm chủ nhà, không thu nhận vĩnh viễn, không sở hữu. kết nối các vùng đất trinh nguyên với nhau.',
        'một chương trình lưu trú đưa một nghệ sĩ từ thành phố hồ chí minh đến lagos, không phải để vào xưởng vẽ mà để sống trong nhà một ai đó và để lại một tác phẩm ở chợ địa phương. một thư viện tuyên ngôn lưu động: mỗi thành phố viết tuyên ngôn của riêng mình, rồi trao tiếp đi.',
        'bảo tàng tồn tại như một sự kiện theo thời gian, hiện diện ba tháng trong một hình thức cố định nào đó, rồi biến mất. rồi xuất hiện lại ở nơi khác. không có địa chỉ cố định. bạn phải đi theo nó.',
        'cứ sáu tháng, một câu hỏi: chúng ta có còn cần tồn tại không? nếu có, nó tự làm mới. nếu không, nó tan biến. không di sản. không quỹ hiến tặng. không bản ngã.',
      ] },
      { label: 'iv. vì sao bắt đầu ở đây. vì sao bắt đầu bây giờ.', paras: [
        'thành phố hồ chí minh không có bảo tàng nghệ thuật đương đại. sự vắng mặt ấy không phải là vấn đề cần giải quyết. đó là nền móng để xây từ đó.',
        'khái niệm kinh điển đồ sộ đã cạn kiệt. nó sinh ra nợ nần, sự loại trừ, màn phô trương và tham nhũng. những vùng đất trinh nguyên có thể đi tắt qua nó hoàn toàn, như điện thoại di động đã đi tắt qua điện thoại bàn.',
        'bạn không cần một tòa nhà để có một bảo tàng. bạn không cần một bộ sưu tập để có nghệ thuật. bạn không cần xin phép để trưng bày một tác phẩm.',
        'một chủ nhà, một tác phẩm, một người xem mỗi lần. rồi thêm một người. rồi thêm một người nữa.\nbản đồ lớn dần. thành phố trở thành tòa nhà. thế giới trở thành bộ sưu tập.\nkhông tường. không chủ sở hữu. không thống trị. chỉ có nghệ thuật, mọc lên nơi nó cần nhất.',
      ] },
      { label: 'v. cái tên', paras: [
        '+1 museum by any other name.',
        '“+1” là một lời mời. bạn luôn là vị khách tiếp theo, chủ nhà tiếp theo, tác phẩm tiếp theo. bảo tàng lớn thêm một mỗi khi có ai đó tham gia.',
        '“by any other name” (dù mang tên nào khác) nghĩa là nó từ chối trở thành một thương hiệu. gọi nó là gì tùy bạn. nó không có nhãn hiệu, không có logo, không có giám đốc để phỏng vấn.',
        'nó đơn giản là điều xảy ra khi người dân ở một thành phố không có bảo tàng nghệ thuật đương đại quyết định trưng bày nghệ thuật bên ngoài tượng đài.',
      ] },
    ],
    manifestoEnd: ['bạn đã là một phần của nó. không cần đơn đăng ký. không mất phí. không cần xin phép.'],
    contact: 'liên hệ với chúng tôi tại {email}.',
  },
  host: { aria: 'đón tác phẩm tiếp theo', line: 'đón tác phẩm tiếp theo: một tác phẩm, trong không gian của bạn, ở bất kỳ đâu trên thế giới.', cta: 'hỏi về việc đón tác phẩm' },
  map: {
    region: 'bản đồ các điểm đặt của +1 museum và các địa điểm MoT+++', controls: 'điều khiển bản đồ', zoomIn: 'phóng to', zoomOut: 'thu nhỏ',
    all: 'tất cả', allAria: 'xem mọi thứ trên bản đồ', full: 'toàn màn hình', leaveFull: 'thoát toàn màn hình',
    ctrlZoom: 'dùng ctrl + cuộn để phóng to bản đồ', cmdZoom: 'dùng ⌘ + cuộn để phóng to bản đồ', twoFingers: 'dùng hai ngón tay để di chuyển bản đồ',
    failed: 'không tải được bản đồ. mọi thứ trên đó đều được liệt kê ở đây và bên dưới.', close: 'đóng',
    style: 'kiểu bản đồ', satellite: 'vệ tinh', street: 'bản đồ',
    siteKind: 'địa điểm MoT+++', byAppointmentOnly: 'chỉ theo lịch hẹn', byAppointment: 'theo lịch hẹn', book: 'đặt lịch tham quan', view: 'xem điểm đặt →', no: 'số {n}',
    photosOf: 'xem ảnh của {name}', siteLabel: '{name}, địa điểm MoT+++, {where}, theo lịch hẹn', placementLabel: 'số {no}, {title}, {artist}',
    base: '/vi/museum/',
  },
  viewer: { close: 'đóng', zoom: 'phóng to', prev: 'ảnh trước', next: 'ảnh sau', share: 'chia sẻ', shareAria: 'chia sẻ ảnh này', copied: 'đã sao chép liên kết', error: 'không tải được ảnh này', photo: 'ảnh: {name}' },
  place: {
    back: '← +1 museum', no: 'số', artist: 'nghệ sĩ', artists: 'nghệ sĩ', medium: 'chất liệu', year: 'năm', lender: 'cho mượn bởi',
    host: 'chủ nhà', where: 'địa điểm', onView: 'thời gian trưng bày', now: ' (hiện tại)', onMap: '{place} trên bản đồ',
    photos: 'ảnh · {n}', morePhotos: 'thêm ảnh · {n}', event: 'sự kiện', events: 'các sự kiện', sameSite: 'tác phẩm khác tại địa điểm này', nav: 'các điểm đặt',
    heroAria: 'xem {n} ảnh của {title}', gridAria: '{verb} {what}, {i} trên {n}', play: 'phát', view: 'xem', video: 'video',
  },
  prosePart: { more: 'đọc thêm', less: 'thu gọn' },
  correction: {
    open: 'có gì sai hoặc còn thiếu? đề xuất chỉnh sửa', title: 'đề xuất chỉnh sửa', thanks: 'cảm ơn bạn. chúng tôi sẽ xem xét.',
    who: 'bạn là ai', me: 'đây là tôi', involved: 'tôi có tham gia', visitor: 'khách tham quan',
    name: 'tên của bạn (không bắt buộc)', email: 'email, để chúng tôi trả lời (không bắt buộc)', change: 'cần thay đổi điều gì', links: 'đường dẫn (không bắt buộc)',
    send: 'gửi', sending: 'đang gửi…', attach: 'ảnh và tài liệu: gửi kèm qua email đến {email}.',
    needWho: 'vui lòng cho biết bạn là ai.', needChange: 'vui lòng cho biết cần thay đổi điều gì.', failed: 'hiện chưa gửi được. vui lòng email đến {email}.',
  },
};

export const MUSEUM: Record<Locale, MuseumStrings> = { en, vi };

/** Each Vietnamese string beside its English one, with a path ("prose.intro.2"): the build's
 *  protected-names check and docs/museum-vi.md both walk this. */
export function pairs(a: unknown = en, b: unknown = vi, path = ''): { where: string; en: string; vi: string }[] {
  if (typeof a === 'string') return [{ where: path, en: a, vi: typeof b === 'string' ? b : '' }];
  if (Array.isArray(a)) return a.flatMap((x, i) => pairs(x, (b as unknown[])?.[i], `${path}.${i + 1}`));
  if (a && typeof a === 'object') return Object.keys(a).flatMap(k => pairs((a as Record<string, unknown>)[k], (b as Record<string, unknown>)?.[k], path ? `${path}.${k}` : k));
  return [];
}
