(function () {
    'use strict';

    function startPlugin() {
        if (window.vk_search_plugin_loaded) return;
        window.vk_search_plugin_loaded = true;

        Lampa.Listener.follow('full', function (e) {
            if (e.type === 'complite') {
                if (!e.data || !e.data.movie) return;

                var render = e.object.activity.render();
                var movie = e.data.movie;

                if (render.find('.button--vk-search').length > 0) return;

                var buttonsContainer = render.find('.full-start-new__buttons');
                if (buttonsContainer.length === 0) {
                    buttonsContainer = render.find('.full-start__buttons');
                }

                if (buttonsContainer.length === 0) return;

                var btn = $(
                    '<div class="full-start__button selector button--vk-search">' +
                        '<svg viewBox="0 0 24 24" fill="currentColor" width="24" height="24" style="margin-right: 8px; flex-shrink: 0;">' +
                            '<path d="M13.162 18.994c.609 0 .858-.406.851-.915-.031-1.917.714-2.949 2.059-1.604 1.488 1.488 1.796 2.519 3.603 2.519h3.2c.808 0 1.126-.26 1.126-.668 0-.863-1.421-2.386-2.625-3.504-1.686-1.565-1.765-1.602-.313-3.486 1.801-2.339 4.157-5.336 2.073-5.336h-3.981c-.772 0-.828.435-1.103 1.083-.995 2.347-2.886 5.387-3.604 4.922-.751-.485-.407-2.406-.35-5.261.015-.754.011-1.271-1.141-1.539-.629-.145-1.241-.205-1.809-.205-2.273 0-3.841.953-2.95 1.119 1.571.293 1.42 3.692 1.054 5.16-.638 2.556-3.036-2.024-4.035-4.305-.241-.548-.315-.974-1.175-.974h-3.255c-.492 0-.787.16-.787.516 0 .602 2.96 6.72 5.786 9.77 2.756 2.975 5.48 2.708 7.376 2.708z"/>' +
                        '</svg>' +
                        '<span>VK Видео</span>' +
                    '</div>'
                );

                btn.on('hover:enter', function () {
                    var title = movie.title || movie.name || movie.original_title || movie.original_name || '';
                    var year = (movie.release_date || movie.first_air_date || '').slice(0, 4);
                    var query = encodeURIComponent((title + ' ' + year).trim());
                    var url = 'https://' + 'vkvideo.ru' + '/?q=' + query;

                    if (Lampa.Platform && typeof Lampa.Platform.openUrl === 'function') {
                        Lampa.Platform.openUrl(url);
                    } else if (typeof Android !== 'undefined' && typeof Android.openUrl === 'function') {
                        Android.openUrl(url);
                    } else {
                        window.open(url, '_blank');
                    }
                });

                buttonsContainer.append(btn);
            }
        });
    }

    if (window.appready) {
        startPlugin();
    } else {
        Lampa.Listener.follow('app', function (e) {
            if (e.type === 'ready') startPlugin();
        });
    }
})();
w
