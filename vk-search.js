(function () {
    'use strict';

    var CONFIG = {
        searchEndpoint: '',
        vkBaseUrl: 'https://vkvideo.ru'
    };

    function formatDuration(sec) {
        var total = parseInt(sec, 10);
        if (!total || isNaN(total) || total <= 0) return '—';

        var hours = Math.floor(total / 3600);
        var minutes = Math.floor((total % 3600) / 60);
        var seconds = total % 60;

        var pad = function (n) {
            return n < 10 ? '0' + n : '' + n;
        };

        if (hours > 0) {
            return hours + ':' + pad(minutes) + ':' + pad(seconds);
        }
        return minutes + ':' + pad(seconds);
    }

    function detectQuality(item) {
        if (item && item.quality) return String(item.quality);

        var text = ((item && item.title) || '') + ' ' + ((item && item.description) || '');
        var match = text.match(/\b(2160p|4K|1440p|2K|1080p|720p|480p|360p|240p|WEB-DL|WEBRip|BDRip|HDRip|CAMRip)\b/i);
        return match ? match[1].toUpperCase() : 'HD / Авто';
    }

    function getMediaMeta(movie) {
        var ruTitle = (movie.title || movie.name || '').trim();
        var origTitle = (movie.original_title || movie.original_name || '').trim();
        var primaryTitle = ruTitle || origTitle || '';
        var year = ((movie.release_date || movie.first_air_date || '') + '').slice(0, 4);
        var isSerial = Boolean(
            movie.name ||
            movie.original_name ||
            movie.first_air_date ||
            (Array.isArray(movie.seasons) && movie.seasons.length > 0)
        );
        var typeLabel = isSerial ? 'сериал' : 'фильм';

        return {
            ruTitle: ruTitle,
            origTitle: origTitle,
            primaryTitle: primaryTitle,
            year: year,
            isSerial: isSerial,
            typeLabel: typeLabel
        };
    }

    function buildQueryVariants(movie) {
        var meta = getMediaMeta(movie);
        var variants = [];
        var seen = {};

        function addVariant(label, queryText) {
            var clean = (queryText || '').replace(/\s+/g, ' ').trim();
            if (!clean || seen[clean.toLowerCase()]) return;
            seen[clean.toLowerCase()] = true;
            variants.push({
                title: label,
                subtitle: clean,
                query: clean
            });
        }

        if (meta.primaryTitle && meta.year) {
            addVariant(
                (meta.isSerial ? 'Сериал' : 'Фильм') + ' + год',
                meta.primaryTitle + ' ' + meta.year + ' ' + meta.typeLabel
            );
            addVariant(
                'Название и год',
                meta.primaryTitle + ' ' + meta.year
            );
        }

        if (meta.primaryTitle) {
            addVariant('Только название', meta.primaryTitle);
            addVariant('С пометкой «' + meta.typeLabel + '»', meta.primaryTitle + ' ' + meta.typeLabel);
        }

        if (meta.origTitle && meta.origTitle !== meta.primaryTitle) {
            addVariant(
                'Оригинальное название',
                meta.origTitle + (meta.year ? ' ' + meta.year : '')
            );
        }

        if (meta.isSerial && meta.primaryTitle) {
            addVariant('1 сезон', meta.primaryTitle + ' 1 сезон');
        }

        return variants;
    }

    function openExternalVkSearch(query) {
        var url = CONFIG.vkBaseUrl + '/?q=' + encodeURIComponent(query);

        if (Lampa.Platform && typeof Lampa.Platform.openUrl === 'function') {
            Lampa.Platform.openUrl(url);
        } else if (typeof Android !== 'undefined' && typeof Android.openUrl === 'function') {
            Android.openUrl(url);
        } else {
            window.open(url, '_blank');
        }
    }

    function playInLampaPlayer(videoItem, movie, query) {
        var streamUrl = videoItem.url || videoItem.stream || videoItem.mp4 || videoItem.hls || '';

        if (!streamUrl) {
            if (Lampa.Noty && typeof Lampa.Noty.show === 'function') {
                Lampa.Noty.show('Прямой поток недоступен — открываю поиск в VK Видео');
            }
            openExternalVkSearch(query || videoItem.title || '');
            return;
        }

        var titleText = videoItem.title || (movie && (movie.title || movie.name)) || 'VK Видео';
        var qualityText = detectQuality(videoItem);
        var durationText = formatDuration(videoItem.duration);
        var qualityMap;

        if (qualityText !== 'HD / Авто') {
            qualityMap = {};
            qualityMap[qualityText] = streamUrl;
        }

        var playlistItem = {
            title: titleText,
            url: streamUrl,
            quality: qualityMap,
            timeline: {
                duration: parseInt(videoItem.duration, 10) || 0,
                time: 0
            },
            subtitles: videoItem.subtitles || []
        };

        if (Lampa.Player && typeof Lampa.Player.play === 'function') {
            Lampa.Player.play(playlistItem);
            if (typeof Lampa.Player.playlist === 'function') {
                Lampa.Player.playlist([playlistItem]);
            }
            if (durationText !== '—' && Lampa.Noty && typeof Lampa.Noty.show === 'function') {
                Lampa.Noty.show(titleText + ' • ' + qualityText + ' • ' + durationText);
            }
        } else {
            openExternalVkSearch(query);
        }
    }

    function fetchVkVideos(query, onSuccess, onError) {
        if (!CONFIG.searchEndpoint) {
            onSuccess([]);
            return;
        }

        var separator = CONFIG.searchEndpoint.indexOf('?') === -1 ? '?' : '&';
        var requestUrl = CONFIG.searchEndpoint + separator + 'q=' + encodeURIComponent(query);

        var network = new Lampa.Reguest();
        network.silent(
            requestUrl,
            function (data) {
                var list = [];
                if (Array.isArray(data)) {
                    list = data;
                } else if (data && Array.isArray(data.items)) {
                    list = data.items;
                } else if (data && Array.isArray(data.results)) {
                    list = data.results;
                }
                onSuccess(list);
            },
            function () {
                if (typeof onError === 'function') {
                    onError();
                } else {
                    onSuccess([]);
                }
            }
        );
    }

    function showResultsMenu(query, videos, movie) {
        var selectItems = [];

        if (!videos || videos.length === 0) {
            selectItems.push({
                title: 'Результаты в приложении/браузере VK Видео',
                subtitle: 'Открыть поиск по запросу: ' + query,
                externalOnly: true
            });
        } else {
            videos.forEach(function (item, index) {
                var quality = detectQuality(item);
                var duration = formatDuration(item.duration);
                var title = item.title || ('Видео #' + (index + 1));

                selectItems.push({
                    title: title,
                    subtitle: 'Качество: ' + quality + '  |  Длительность: ' + duration,
                    videoData: item
                });
            });

            selectItems.push({
                title: 'Открыть этот же запрос на VK Видео',
                subtitle: 'Внешний переход по запросу: ' + query,
                externalOnly: true
            });
        }

        Lampa.Select.show({
            title: 'VK Видео: ' + query,
            items: selectItems,
            onSelect: function (selected) {
                if (selected.externalOnly) {
                    openExternalVkSearch(query);
                    return;
                }
                playInLampaPlayer(selected.videoData, movie, query);
            },
            onBack: function () {
                Lampa.Controller.toggle('full_start');
            }
        });
    }

    function runSearch(query, movie) {
        var cleanQuery = (query || '').trim();
        if (!cleanQuery) return;

        if (Lampa.Noty && typeof Lampa.Noty.show === 'function') {
            Lampa.Noty.show('Поиск в VK Видео: ' + cleanQuery);
        }

        fetchVkVideos(
            cleanQuery,
            function (videos) {
                showResultsMenu(cleanQuery, videos, movie);
            },
            function () {
                showResultsMenu(cleanQuery, [], movie);
            }
        );
    }

    function openCustomQueryInput(movie, defaultQuery) {
        if (Lampa.Input && typeof Lampa.Input.edit === 'function') {
            Lampa.Input.edit(
                {
                    title: 'Свой поисковый запрос (VK Видео)',
                    value: defaultQuery || '',
                    free: true,
                    nosave: true
                },
                function (newValue) {
                    if (newValue && newValue.trim()) {
                        runSearch(newValue.trim(), movie);
                    }
                }
            );
        } else {
            var manual = window.prompt('Введите запрос для поиска в VK Видео:', defaultQuery || '');
            if (manual && manual.trim()) {
                runSearch(manual.trim(), movie);
            }
        }
    }

    function openSearchVariantsMenu(movie) {
        var meta = getMediaMeta(movie);
        var variants = buildQueryVariants(movie);
        var menuItems = [];

        menuItems.push({
            title: 'Ввести свой запрос вручную',
            subtitle: 'Найти конкретный перевод, сезон, серию или видео',
            customInput: true
        });

        variants.forEach(function (v) {
            menuItems.push({
                title: v.title,
                subtitle: v.subtitle,
                query: v.query
            });
        });

        if (menuItems.length === 1) {
            openCustomQueryInput(movie, meta.primaryTitle);
            return;
        }

        Lampa.Select.show({
            title: 'Варианты поиска — ' + (meta.primaryTitle || 'Медиа'),
            items: menuItems,
            onSelect: function (item) {
                if (item.customInput) {
                    openCustomQueryInput(movie, meta.primaryTitle);
                } else {
                    runSearch(item.query, movie);
                }
            },
            onBack: function () {
                Lampa.Controller.toggle('full_start');
            }
        });
    }

    function createButton(movie) {
        var btn = $(
            '<div class="full-start__button selector button--vk-search">' +
                '<svg viewBox="0 0 24 24" fill="currentColor" width="24" height="24" style="margin-right: 8px; flex-shrink: 0;">' +
                    '<path d="M13.162 18.994c.609 0 .858-.406.851-.915-.031-1.917.714-2.949 2.059-1.604 1.488 1.488 1.796 2.519 3.603 2.519h3.2c.808 0 1.126-.26 1.126-.668 0-.863-1.421-2.386-2.625-3.504-1.686-1.565-1.765-1.602-.313-3.486 1.801-2.339 4.157-5.336 2.073-5.336h-3.981c-.772 0-.828.435-1.103 1.083-.995 2.347-2.886 5.387-3.604 4.922-.751-.485-.407-2.406-.35-5.261.015-.754.011-1.271-1.141-1.539-.629-.145-1.241-.205-1.809-.205-2.273 0-3.841.953-2.95 1.119 1.571.293 1.42 3.692 1.054 5.16-.638 2.556-3.036-2.024-4.035-4.305-.241-.548-.315-.974-1.175-.974h-3.255c-.492 0-.787.16-.787.516 0 .602 2.96 6.72 5.786 9.77 2.756 2.975 5.48 2.708 7.376 2.708z"/>' +
                '</svg>' +
                '<span>VK Видео</span>' +
            '</div>'
        );

        btn.on('hover:enter', function () {
            try {
                openSearchVariantsMenu(movie);
            } catch (err) {
                if (Lampa.Noty) Lampa.Noty.show('Ошибка VK Видео: ' + err.message);
            }
        });

        return btn;
    }

    function startPlugin() {
        try {
            if (window.vk_search_plugin_loaded) return;
            window.vk_search_plugin_loaded = true;

            Lampa.Listener.follow('full', function (e) {
                try {
                    if (e.type !== 'complete' && e.type !== 'complite') return;
                    if (!e.data || !e.data.movie || !e.object || !e.object.activity) return;

                    var render = e.object.activity.render();
                    if (!render || render.find('.button--vk-search').length > 0) return;

                    var buttonsContainer = render.find('.full-start-new__buttons');
                    if (buttonsContainer.length === 0) {
                        buttonsContainer = render.find('.full-start__buttons');
                    }
                    if (buttonsContainer.length === 0) return;

                    var btn = createButton(e.data.movie);
                    buttonsContainer.append(btn);
                } catch (innerErr) {
                    console.error('VK Search render error:', innerErr);
                }
            });
        } catch (e) {
            console.error('VK Search init error:', e);
        }
    }

    if (window.appready) {
        startPlugin();
    } else {
        Lampa.Listener.follow('app', function (e) {
            if (e.type === 'ready') startPlugin();
        });
    }
})();
