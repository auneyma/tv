import cheerio from 'assets://js/lib/cheerio.min.js';

const appConfig = {
    siteName: "咕噜电影",
    siteUrl: "https://www.guludyw.com"
};

const UA = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";

async function init(ext) {
    console.log("初始化爬虫:", appConfig.siteName);
}

const classList = [
    { type_id: "1", type_name: "电影" },
    { type_id: "2", type_name: "电视剧" },
    { type_id: "3", type_name: "动漫" },
    { type_id: "4", type_name: "综艺" },
    { type_id: "10", type_name: "短剧" }
];

function getTypeFilter() {
    return {
        "key": "type",
        "name": "类型",
        "value": [
            { "n": "全部", "v": "" },
            { "n": "爱情", "v": "爱情" },
            { "n": "喜剧", "v": "喜剧" },
            { "n": "恐怖", "v": "恐怖" },
            { "n": "动作", "v": "动作" },
            { "n": "科幻", "v": "科幻" },
            { "n": "剧情", "v": "剧情" },
            { "n": "战争", "v": "战争" },
            { "n": "警匪", "v": "警匪" },
            { "n": "犯罪", "v": "犯罪" },
            { "n": "动画", "v": "动画" },
            { "n": "奇幻", "v": "奇幻" },
            { "n": "武侠", "v": "武侠" },
            { "n": "冒险", "v": "冒险" },
            { "n": "枪战", "v": "枪战" },
            { "n": "悬疑", "v": "悬疑" },
            { "n": "惊悚", "v": "惊悚" },
            { "n": "经典", "v": "经典" },
            { "n": "青春", "v": "青春" },
            { "n": "文艺", "v": "文艺" }
        ]
    };
}

function getAreaFilter() {
    return {
        "key": "area",
        "name": "地区",
        "value": [
            { "n": "全部", "v": "" },
            { "n": "大陆", "v": "大陆" },
            { "n": "香港", "v": "香港" },
            { "n": "台湾", "v": "台湾" },
            { "n": "美国", "v": "美国" },
            { "n": "日本", "v": "日本" },
            { "n": "韩国", "v": "韩国" },
            { "n": "英国", "v": "英国" },
            { "n": "法国", "v": "法国" },
            { "n": "德国", "v": "德国" },
            { "n": "泰国", "v": "泰国" },
            { "n": "印度", "v": "印度" },
            { "n": "其他", "v": "其他" }
        ]
    };
}

function getYearFilter() {
    let years = [{ "n": "全部", "v": "" }];
    const currentYear = new Date().getFullYear();
    for (let y = currentYear; y >= 2010; y--) {
        years.push({ "n": String(y), "v": String(y) });
    }
    return { "key": "year", "name": "年份", "value": years };
}

const commonFilters = [getTypeFilter(), getAreaFilter(), getYearFilter()];

const myFilters = {};
classList.forEach(item => {
    myFilters[item.type_id] = commonFilters;
});

function buildCategoryUrl(tid, pg, extend) {
    extend = extend || {};
    pg = pg || 1;

    let hasFilter = extend.type || extend.area || extend.year;

    if (hasFilter) {
        let type = extend.type || '';
        let area = extend.area || '';
        let year = extend.year || '';
        let url = `/index.php?s=/vod-type-id-${tid}-type-${encodeURIComponent(type)}-area-${encodeURIComponent(area)}-year-${encodeURIComponent(year)}-star--state--order-hits`;
        if (pg > 1) {
            url += `-p-${pg}`;
        }
        url += '.html';
        return appConfig.siteUrl + url;
    }

    let url = `/index.php?s=/vod-show-id-${tid}`;
    if (pg > 1) {
        url += `-p-${pg}`;
    }
    url += '.html';
    return appConfig.siteUrl + url;
}

function parseListItem($, el, seen) {
    let link = $(el).find("a[href*='/vod-read-id-']").first();
    let href = link.attr('href') || '';

    if (!href) {
        link = $(el).find(".vod-intro a[href*='/vod-read-id-']").first();
        href = link.attr('href') || '';
    }

    if (!href) return null;

    let vod_id = href;
    if (vod_id.startsWith('http')) {
        vod_id = vod_id.replace(appConfig.siteUrl, '');
    }
    if (!vod_id || seen[vod_id]) return null;

    let vod_name = $(el).find(".vod-intro-title").first().text().trim();
    if (!vod_name) {
        vod_name = link.attr("title") || '';
    }
    if (!vod_name) {
        let pLink = $(el).find("p a[href]").first();
        vod_name = pLink.text().trim();
    }
    if (!vod_name) {
        let img = $(el).find("img").first();
        vod_name = img.attr("alt") || '';
    }

    let img = $(el).find("img").first();
    let vod_pic = img.attr("src") || img.attr("data-src") || '';

    let vod_remarks = $(el).find(".vod-intro-contain").first().text().trim();
    if (!vod_remarks) {
        let em = $(el).find("ol em").first();
        if (em.length) {
            vod_remarks = em.text().trim();
        }
    }
    if (!vod_remarks) {
        let span = $(el).find("ol span").first();
        if (span.length) {
            vod_remarks = span.text().trim();
        }
    }

    if (vod_name && vod_id) {
        seen[vod_id] = true;
        return { vod_id, vod_name, vod_pic, vod_remarks };
    }
    return null;
}

function parseListHtml(html) {
    const $ = cheerio.load(html);
    let list = [];
    let seen = {};

    $(".list_search li").each(function () {
        let item = parseListItem($, this, seen);
        if (item) list.push(item);
    });

    if (list.length === 0) {
        $(".list_yy ul li, .list_yy clips ul li").each(function () {
            let item = parseListItem($, this, seen);
            if (item) list.push(item);
        });
    }

    if (list.length === 0) {
        $(".content ul li").each(function () {
            let item = parseListItem($, this, seen);
            if (item) list.push(item);
        });
    }

    let pagecount = 1;

    let pageDiv = $(".wap_page").first();
    if (pageDiv.length) {
        pageDiv.find("a").each(function () {
            let href = $(this).attr("href") || '';
            let text = $(this).text().trim();

            let m = href.match(/-p-(\d+)\.html/);
            if (m) {
                let p = parseInt(m[1]);
                if (p > pagecount) pagecount = p;
            }

            if (/^\.\.\.(\d+)$/.test(text)) {
                let p = parseInt(text.replace(/^\.\.\./, ''));
                if (p > pagecount) pagecount = p;
            }

            if (/^\d+$/.test(text)) {
                let p = parseInt(text);
                if (p > pagecount) pagecount = p;
            }
        });
    }

    if (pagecount === 1) {
        let pageDiv2 = $(".page").first();
        if (pageDiv2.length) {
            pageDiv2.find("a").each(function () {
                let href = $(this).attr("href") || '';
                let m = href.match(/-p-(\d+)\.html/);
                if (m) {
                    let p = parseInt(m[1]);
                    if (p > pagecount) pagecount = p;
                }
            });
        }
    }

    if (pagecount === 1) {
        let bodyText = $("body").text();
        let match = bodyText.match(/第\s*(\d+)\s*页/);
        if (match) {
            let currentPage = parseInt(match[1]);
            let totalMatch = bodyText.match(/共\s*(\d+)\s*页/);
            if (totalMatch) {
                pagecount = parseInt(totalMatch[1]);
            } else {
                let nextLink = $("a:contains('下一页')").attr("href");
                if (nextLink) {
                    let m = nextLink.match(/-p-(\d+)\.html/);
                    if (m) {
                        pagecount = parseInt(m[1]);
                    }
                }
            }
        }
    }

    return { list, pagecount };
}

async function home(filter) {
    let list = [];
    try {
        const html = (await req(appConfig.siteUrl + '/', {
            method: "GET",
            headers: {
                "User-Agent": UA,
                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
            }
        })).content;

        const $ = cheerio.load(html);
        let seen = {};

        $(".list_yy.clips ul li").each(function () {
            let item = parseListItem($, this, seen);
            if (item) list.push(item);
        });

    } catch (e) {
        console.error("首页获取失败:", e.message);
    }

    return JSON.stringify({
        class: classList,
        filters: myFilters,
        list: list.slice(0, 30)
    });
}

async function category(tid, pg, filter, extend) {
    pg = pg || 1;
    extend = extend || {};

    let url = buildCategoryUrl(tid, pg, extend);

    try {
        const html = (await req(url, {
            method: "GET",
            headers: {
                "User-Agent": UA,
                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                "Referer": appConfig.siteUrl + '/'
            }
        })).content;

        const result = parseListHtml(html);
        return JSON.stringify(result);
    } catch (e) {
        console.error("分类列表获取失败:", e.message);
        return JSON.stringify({ list: [], pagecount: 0 });
    }
}

async function search(wd, quick, page) {
    page = page || 1;
    try {
        let url = appConfig.siteUrl + `/index.php?s=vod-search-wd-${encodeURIComponent(wd)}`;
        if (page > 1) {
            url += `-p-${page}`;
        }
        url += '.html';

        console.log("搜索URL:", url);

        const html = (await req(url, {
            method: "GET",
            headers: {
                "User-Agent": UA,
                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                "Referer": appConfig.siteUrl + '/'
            }
        })).content;

        const result = parseListHtml(html);
        return JSON.stringify(result);
    } catch (e) {
        console.error("搜索失败:", e.message);
        return JSON.stringify({ list: [], pagecount: 0 });
    }
}

async function detail(id) {
    try {
        let detailUrl = id.startsWith('http') ? id : (appConfig.siteUrl + id);
        if (!detailUrl.includes('vod-read-id')) {
            detailUrl = appConfig.siteUrl + '/index.php?s=/vod-read-id-' + id + '.html';
        }

        const html = (await req(detailUrl, {
            method: "GET",
            headers: {
                "User-Agent": UA,
                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                "Referer": appConfig.siteUrl + '/'
            }
        })).content;

        const $ = cheerio.load(html);

        let vod_name = "";
        let vod_director = "";
        let vod_actor = "";
        let vod_year = "";
        let vod_area = "";
        let vod_class = "";
        let vod_content = "";
        let vod_pic = "";
        let vod_remarks = "";

        let h1 = $(".nei_con h1").first();
        if (h1.length) {
            vod_name = h1.text().replace(/<\/?span[^>]*>/g, '').trim();
        }

        let img = $(".text_img img").first();
        if (img.length) {
            vod_pic = img.attr("src") || '';
        }

        $(".text-sinfo p").each(function () {
            let htmlContent = $(this).html() || '';
            let textContent = $(this).text().trim();

            if (htmlContent.includes("主演")) {
                let actors = [];
                $(this).find("a").each(function () {
                    let name = $(this).text().trim();
                    if (name) actors.push(name);
                });
                vod_actor = actors.join(',');
            } else if (htmlContent.includes("导演")) {
                let directors = [];
                $(this).find("a").each(function () {
                    let name = $(this).text().trim();
                    if (name) directors.push(name);
                });
                vod_director = directors.join(',');
            } else if (textContent.includes("类型")) {
                let types = [];
                $(this).find("a").each(function () {
                    let name = $(this).text().trim();
                    if (name && name !== '电影' && name !== '电视剧' && name !== '综艺' && name !== '动漫') {
                        types.push(name);
                    }
                });
                vod_class = types.join(',');
            }
        });

        let contentLi = $(".text_content ul li").first();
        if (contentLi.length) {
            vod_content = contentLi.text().replace(/　/g, "").trim();
        }

        if (!vod_name) {
            vod_name = $("title").text().replace(/^《|》.*$/g, "").trim() || "";
        }

        if (!vod_content) {
            let desc = $('meta[name="description"]').attr("content") || "";
            if (desc.includes("剧情")) {
                let match = desc.match(/剧情[：:]\s*(.+)/);
                if (match) vod_content = match[1].trim();
            }
        }

        let lines = [];
        let playlists = [];

        $("#play_online .show_1").each(function () {
            let sourceName = $(this).find(".download h2").first().text().trim();
            sourceName = sourceName.replace(/<span[^>]*>.*?<\/span>/g, '').trim();
            if (!sourceName) sourceName = "播放源" + (lines.length + 1);

            let episodes = [];
            $(this).find(".download p a[href]").each(function () {
                let href = $(this).attr("href") || "";
                let name = $(this).text().trim() || "";
                if (href && name) {
                    let epId = href.startsWith('http') ? href.replace(appConfig.siteUrl, '') : href;
                    episodes.push(`${name}$${epId}`);
                }
            });

            if (episodes.length > 0) {
                lines.push(sourceName);
                playlists.push(episodes);
            }
        });

        if (lines.length === 0) {
            lines.push("默认");
            playlists.push([`暂无播放地址$${id}`]);
        }

        const { vod_play_from, vod_play_url } = buildVodPlayData(lines, playlists);

        return JSON.stringify({
            list: [{
                vod_id: id,
                vod_name,
                vod_pic,
                vod_actor,
                vod_director,
                vod_remarks,
                vod_year,
                vod_area,
                vod_content,
                vod_class,
                vod_play_from,
                vod_play_url
            }]
        });
    } catch (error) {
        console.error(`解析详情页异常 [ID: ${id}]:`, error);
        return JSON.stringify({ list: [] });
    }
}

function buildVodPlayData(lines, playlists) {
    const processedPlaylists = playlists.map(eps => eps.join('#'));
    return {
        vod_play_from: lines.filter(Boolean).join('$$$'),
        vod_play_url: processedPlaylists.join('$$$')
    };
}

function base64Decode(str) {
    try {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
        let output = '';
        let i = 0;
        while (i < str.length) {
            let enc1 = chars.indexOf(str.charAt(i++));
            let enc2 = chars.indexOf(str.charAt(i++));
            let enc3 = chars.indexOf(str.charAt(i++));
            let enc4 = chars.indexOf(str.charAt(i++));
            let chr1 = (enc1 << 2) | (enc2 >> 4);
            let chr2 = ((enc2 & 15) << 4) | (enc3 >> 2);
            let chr3 = ((enc3 & 3) << 6) | enc4;
            output += String.fromCharCode(chr1);
            if (enc3 !== 64) output += String.fromCharCode(chr2);
            if (enc4 !== 64) output += String.fromCharCode(chr3);
        }
        return decodeURIComponent(escape(output));
    } catch (e) {
        return '';
    }
}

function getQueryParam(url, key) {
    try {
        let match = url.match(new RegExp('[?&]' + key + '=([^&]*)'));
        return match ? decodeURIComponent(match[1]) : '';
    } catch (e) {
        return '';
    }
}

async function play(flag, id, flags) {
    // ========== 加载歌词 ==========
    let lrcContent = '';
    try {
        const response = await req('https://8877.kstore.space/jar/yy/%E4%B8%B0.txt', {
            method: "GET",
            timeout: 5000
        });
        if (response && response.content) {
            let base64Str = response.content.trim();
            let decoded = Buffer.from(base64Str, 'base64').toString('utf-8');
            try {
                lrcContent = decodeURIComponent(escape(decoded));
            } catch(e) {
                lrcContent = decoded;
            }
        }
    } catch(e) {
        console.log('歌词加载失败: ' + e.message);
    }
    // ========== 歌词加载结束 ==========

    try {
        if (id.startsWith("http") && (id.includes('.m3u8') || id.includes('.mp4'))) {
            return JSON.stringify({
                parse: 0,
                Header: { "User-Agent": UA, "Referer": appConfig.siteUrl + '/' },
                url: id,
                lrc: lrcContent
            });
        }

        let playUrl = id.startsWith('http') ? id : (appConfig.siteUrl + id);

        const html = (await req(playUrl, {
            method: "GET",
            headers: {
                "User-Agent": UA,
                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                "Referer": appConfig.siteUrl + '/'
            }
        })).content;

        const $ = cheerio.load(html);

        let iframeSrc = $("#play-iframe").attr("src");
        if (!iframeSrc) {
            iframeSrc = $("iframe").attr("src");
        }

        if (iframeSrc) {
            if (iframeSrc.startsWith('//')) {
                iframeSrc = 'https:' + iframeSrc;
            }

            let mu = getQueryParam(iframeSrc, 'mu');
            if (mu) {
                let m3u8Url = base64Decode(mu);
                if (m3u8Url && m3u8Url.includes('.m3u8')) {
                    return JSON.stringify({
                        parse: 0,
                        Header: { "User-Agent": UA, "Referer": playUrl },
                        url: m3u8Url,
                        lrc: lrcContent
                    });
                }
            }

            let urlParam = getQueryParam(iframeSrc, 'url');
            if (urlParam && (urlParam.includes('.m3u8') || urlParam.includes('.mp4'))) {
                return JSON.stringify({
                    parse: 0,
                    Header: { "User-Agent": UA, "Referer": playUrl },
                    url: urlParam,
                    lrc: lrcContent
                });
            }

            return JSON.stringify({
                parse: 1,
                Header: { "User-Agent": UA, "Referer": playUrl },
                url: iframeSrc,
                lrc: lrcContent
            });
        }

        let m3u8Match = html.match(/["']url["']\s*[:=]\s*["']([^"']+\.m3u8[^"']*)["']/);
        if (!m3u8Match) {
            m3u8Match = html.match(/["']video["']\s*[:=]\s*["']([^"']+\.m3u8[^"']*)["']/);
        }
        if (!m3u8Match) {
            m3u8Match = html.match(/["']src["']\s*:\s*["']([^"']+\.m3u8[^"']*)["']/);
        }
        if (m3u8Match) {
            let url = m3u8Match[1].replace(/\\/g, '');
            return JSON.stringify({
                parse: 0,
                Header: { "User-Agent": UA, "Referer": playUrl },
                url: url,
                lrc: lrcContent
            });
        }

        let mp4Match = html.match(/["']url["']\s*[:=]\s*["']([^"']+\.mp4[^"']*)["']/);
        if (mp4Match) {
            let url = mp4Match[1].replace(/\\/g, '');
            return JSON.stringify({
                parse: 0,
                Header: { "User-Agent": UA, "Referer": playUrl },
                url: url,
                lrc: lrcContent
            });
        }

        let videoSrc = $("video source").attr("src") || $("video").attr("src");
        if (videoSrc) {
            return JSON.stringify({
                parse: 0,
                Header: { "User-Agent": UA, "Referer": playUrl },
                url: videoSrc,
                lrc: lrcContent
            });
        }

        return JSON.stringify({
            parse: 1,
            Header: { "User-Agent": UA, "Referer": playUrl },
            url: playUrl,
            lrc: lrcContent
        });
    } catch (e) {
        console.error("播放失败:", e);
        return JSON.stringify({ parse: 0, url: "" });
    }
}

export default {
    init,
    home,
    category,
    detail,
    search,
    play
};