const PlaylistConverter = {
    async parse(input, options, progressCallback) {
        if (!input || typeof input !== 'string') {
            throw new Error('Invalid input data');
        }

        const trimmed = input.trim();
        let songs = [];

        if (trimmed.startsWith('<?xml') || trimmed.startsWith('<plist')) {
            songs = this.parseXml(trimmed);
        } else if (trimmed.startsWith('<div') || trimmed.includes('songs-list-row')) {
            songs = this.parseHtml(trimmed);
        } else {
            songs = this.parseTsv(trimmed);
        }

        progressCallback?.({ text: `Succesfully parsed ${songs.length} tracks.` });

        return {
            songs: songs
        };
    },

    parseXml(xmlText) {
        const parser = new DOMParser();
        const doc = parser.parseFromString(xmlText, 'application/xml');
        // Usually Apple Music XML has <plist><dict><key>Tracks</key><dict>...
        const tracksKey = Array.from(doc.querySelectorAll('key')).find(k => k.textContent === 'Tracks');
        if (!tracksKey) return [];

        const tracksDict = tracksKey.nextElementSibling;
        if (!tracksDict || tracksDict.tagName !== 'dict') return [];

        const albums = new Set();
        const songs = [];
        const trackDicts = tracksDict.querySelectorAll('dict');

        for (const track of trackDicts) {
            let name = '', artist = '', album = '';
            const keys = track.querySelectorAll('key');
            keys.forEach(keyNode => {
                const nextNode = keyNode.nextElementSibling;
                if (!nextNode) return;

                const val = nextNode.textContent || '';
                if (keyNode.textContent === 'Name') name = val;
                if (keyNode.textContent === 'Artist') artist = val;
                if (keyNode.textContent === 'Album') album = val;
            });

            songs.push({ title: name, artist: artist, album: album });
        }
        return songs;
    },

    parseTsv(tsvText) {
        const lines = tsvText.split('\n');
        const songs = [];

        for (let i = 1; i < lines.length; i++) { // Skip header
            const line = lines[i].trim();
            if (!line) continue;

            const cols = line.split('\t');
            if (cols.length < 4) continue;

            const name = cols[0];
            const artist = cols[1];
            const album = cols[3];

            songs.push({ title: name, artist: artist, album: album });
        }
        return songs;
    },

    parseHtml(htmlText) {
        const parser = new DOMParser();
        const doc = parser.parseFromString(htmlText, 'text/html');
        const rows = doc.querySelectorAll('.songs-list-row');
        const songs = [];

        rows.forEach(row => {
            const titleElem = row.querySelector('[data-testid="track-title"]');
            const artistElem = row.querySelector('[data-testid="track-title-by-line"]');
            const albumElem = row.querySelector('[data-testid="track-column-tertiary"]');

            const title = titleElem ? titleElem.textContent.trim().replace(/\s+/g, ' ') : "Unknown Title";
            const artist = artistElem ? artistElem.textContent.trim().replace(/\s+/g, ' ') : "Unknown Artist";
            const album = albumElem ? albumElem.textContent.trim().replace(/\s+/g, ' ') : "Unknown Album";

            songs.push({ title, artist, album });
        });
        return songs;
    }
};

window.PlaylistConverter = PlaylistConverter;