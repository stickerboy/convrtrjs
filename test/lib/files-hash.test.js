import { describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import zlib from "node:zlib";
import { getFileHeader, matchFileHeader, convertToHexString, HEADER_LENGTH, extensionOf, nameMismatch, looksLikeText } from "../../assets/js/lib/files/check.js";
import HEADERS from "../../assets/js/data/headers.json" with { type: "json" };
import { generateHashes, crc32 } from "../../assets/js/lib/ciphers/hash.js";

describe("file check", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0x0D, 0x49, 0x48, 0x44, 0x52, ...Array(24).fill(0xFF)]);
    const text = (string) => [...Buffer.from(string, "latin1")];

    it("formats bytes as hex", () => {
        assert.equal(convertToHexString(new Uint8Array([0, 15, 255])), "00 0f ff");
    });
    it("recognises a PNG header", () => {
        const match = matchFileHeader("89 50 4e 47 0d 0a 1a 0a");
        assert.equal(match.name, "PNG image");
        assert.deepEqual(match.extensions, ["png"]);
        assert.equal(match.header, "89 50 4E 47 0D 0A 1A 0A");
    });
    it("returns null for an unknown header", () => {
        assert.equal(matchFileHeader("00 11 22 33"), null);
    });
    it("only matches headers at the start of a file", () => {
        // "BM" (BMP) and "MZ" (Windows program) partway in
        assert.equal(matchFileHeader(text("hello BM MZ")), null);
    });
    it("prefers the longest header that matches", () => {
        assert.equal(matchFileHeader("FF FE 00 00 41 00").name, "UTF-32 text (little endian)");
        assert.equal(matchFileHeader("FF FE 41 00").name, "UTF-16 text (little endian)");
    });
    it("matches any byte where a header has ??", () => {
        const webp = [...text("RIFF"), 1, 2, 3, 4, ...text("WEBPVP8 ")];
        assert.equal(matchFileHeader(webp).name, "WebP image");
        assert.deepEqual(matchFileHeader(webp).mask, [true, true, true, true, false, false, false, false, true, true, true, true]);
        assert.equal(matchFileHeader([...text("RIFF"), 1, 2, 3, 4, ...text("WAVE")]).name, "WAV audio");
        assert.equal(matchFileHeader([...text("RIFF"), 1, 2, 3, 4, ...text("XXXX")]).name, "RIFF file");
        assert.equal(matchFileHeader([0, 0, 0, 0x18, ...text("ftypheic")]).name, "HEIC image");
        assert.equal(matchFileHeader([0, 0, 0, 0x18, ...text("ftypzzzz")]).name, "ISO media");
    });
    it("tells MP3 and GIF apart", () => {
        assert.equal(matchFileHeader(text("ID3\x03\x00")).name, "MP3 audio");
        assert.equal(matchFileHeader(text("GIF89a")).name, "GIF image");
    });
    it("matches the OpenSSH private key header within the bytes read", () => {
        assert.equal(matchFileHeader(text("-----BEGIN OPENSSH PRIVATE KEY-----\nb3Blbn")).name, "OpenSSH private key");
        assert.equal(matchFileHeader(text("-----BEGIN CERTIFICATE-----")).name, "PEM file");
    });
    it("reads the first 36 bytes of a file", async () => {
        const header = await getFileHeader(new Blob([png]));
        assert.equal(header.bytes.length, 36);
        assert.equal(header.hex.split(" ").length, 36);
        assert.equal(header.match.name, "PNG image");
    });
    it("keeps every header within the bytes read, written as hex or ??", () => {
        for (const { name, hex } of HEADERS) {
            for (const header of hex) {
                assert.match(header, /^(?:[0-9A-F]{2}|\?\?)(?: (?:[0-9A-F]{2}|\?\?))*$/, name);
                assert.ok(header.split(" ").length <= HEADER_LENGTH, name);
            }
        }
    });
    it("has no header twice", () => {
        const all = HEADERS.flatMap((type) => type.hex);
        assert.equal(new Set(all).size, all.length);
    });
    it("reads a name's extension, skipping version numbers after it", () => {
        assert.equal(extensionOf("photo.JPG"), "jpg");
        assert.equal(extensionOf("libz.so.1.2"), "so");
        assert.equal(extensionOf("archive.tar.gz"), "gz");
        assert.equal(extensionOf("report.2024"), "2024");
        assert.equal(extensionOf("README"), "");
    });
    it("warns when a name doesn't fit its header, but not for types any name fits", () => {
        const png = matchFileHeader("89 50 4E 47 0D 0A 1A 0A");
        assert.equal(nameMismatch("image.png", png), false);
        assert.equal(nameMismatch("notes.txt", png), true);
        assert.equal(nameMismatch("no-extension", png), false);
        // A byte order mark only says how text is stored, so a .json with one is fine
        const utf8 = matchFileHeader("EF BB BF 7B");
        assert.equal(utf8.anyName, true);
        assert.equal(nameMismatch("data.json", utf8), false);
        assert.equal(nameMismatch("macro.xlsm", matchFileHeader("50 4B 03 04")), false);
        assert.equal(nameMismatch("libz.so.1", matchFileHeader("7F 45 4C 46")), false);
        assert.equal(nameMismatch("anything.bin", null), false);
    });
    it("tells plain text from binary", () => {
        const bytes = (text) => new TextEncoder().encode(text);
        assert.equal(looksLikeText(bytes("Hello, world!\r\n\tSecond line")), true);
        assert.equal(looksLikeText(bytes("Café ✓ 😀")), true);
        // The bytes read can end halfway through a character
        assert.equal(looksLikeText(bytes("abc😀").subarray(0, 5)), true);
        assert.equal(looksLikeText(new Uint8Array([0x00, 0x01, 0x02, 0x41])), false);
        assert.equal(looksLikeText(new Uint8Array([0xFF, 0x41, 0x42, 0x43, 0x44])), false);
        assert.equal(looksLikeText(new Uint8Array()), false);
    });
});

describe("hashes", () => {
    // Published test vectors for every method: MD5 from RFC 1321 (appendix A.5); SHA-1 and SHA-2 from
    // NIST's FIPS 180 examples; RIPEMD-160 from its designers' page (Bosselaers); SHA-3 from NIST's FIPS 202 examples;
    // Keccak from the Keccak team's reference outputs (Keccak-256 of "" is also Ethereum's well-known empty hash); CRC-32
    // from the CRC catalogue's check value
    const ABC_LONG = "abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq";
    const vectors = {
        MD5: [
            ["", "d41d8cd98f00b204e9800998ecf8427e"],
            ["abc", "900150983cd24fb0d6963f7d28e17f72"],
            ["message digest", "f96b697d7cb7938d525a2f31aaf161d0"],
            ["abcdefghijklmnopqrstuvwxyz", "c3fcd3d76192e4007dfb496cca67e13b"],
        ],
        SHA1: [
            ["abc", "a9993e364706816aba3e25717850c26c9cd0d89d"],
            [ABC_LONG, "84983e441c3bd26ebaae4aa1f95129e5e54670f1"],
        ],
        RIPEMD160: [
            ["", "9c1185a5c5e9fc54612808977ee8f548b2258d31"],
            ["abc", "8eb208f7e05d987a9b044a8e98c6b087f15a0bfc"],
            ["message digest", "5d0689ef49d2fae572b881b123a85ffa21595f36"],
        ],
        SHA224: [
            ["", "d14a028c2a3a2bc9476102bb288234c415a2b01f828ea62ac5b3e42f"],
            ["abc", "23097d223405d8228642a477bda255b32aadbce4bda0b3f7e36c9da7"],
        ],
        SHA256: [
            ["abc", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"],
            [ABC_LONG, "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1"],
        ],
        SHA384: [
            ["", "38b060a751ac96384cd9327eb1b1e36a21fdb71114be07434c0cc7bf63f6e1da274edebfe76f65fbd51ad2f14898b95b"],
            ["abc", "cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7"],
        ],
        SHA512: [
            ["", "cf83e1357eefb8bdf1542850d66d8007d620e4050b5715dc83f4a921d36ce9ce47d0d13c5d85f2b0ff8318d2877eec2f63b931bd47417a81a538327af927da3e"],
            ["abc", "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f"],
        ],
        SHA3224: [
            ["", "6b4e03423667dbb73b6e15454f0eb1abd4597f9a1b078e3f5b5a6bc7"],
            ["abc", "e642824c3f8cf24ad09234ee7d3c766fc9a3a5168d0c94ad73b46fdf"],
        ],
        SHA3256: [
            ["", "a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a"],
            ["abc", "3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532"],
        ],
        SHA3384: [
            ["", "0c63a75b845e4f7d01107d852e4c2485c51a50aaaa94fc61995e71bbee983a2ac3713831264adb47fb6bd1e058d5f004"],
            ["abc", "ec01498288516fc926459f58e2c6ad8df9b473cb0fc08c2596da7cf0e49be4b298d88cea927ac7f539f1edf228376d25"],
        ],
        SHA3512: [
            ["", "a69f73cca23a9ac5c8b567dc185a756e97c982164fe25859e0d1dcc1475c80a615b2123af1f5f94c11e3e9402c3ac558f500199d95b6d3e301758586281dcd26"],
            ["abc", "b751850b1a57168a5693cd924b6b096e08f621827444f70d884f5d0240d2712e10e116e9192af3c91a7ec57647e3934057340b4cf408d5a56592f8274eec53f0"],
        ],
        KECCAK224: [["", "f71837502ba8e10837bdd8d365adb85591895602fc552b48b7390abd"]],
        KECCAK256: [
            ["", "c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470"],
            ["abc", "4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45"],
        ],
        KECCAK384: [["", "2c23146a63a29acf99e73b88f8c24eaa7dc60aa771780ccc006afbfa8fe2479b2dd2b21362337441ac12b515911957ff"]],
        KECCAK512: [["", "0eab42de4c3ceb9235fc91acffe746b29c29a8c366b7c60e4e67c466f36a4304c00fa9caf9d87976ba469bcbe06713b435f091ef2769fb160cdab33d3670680e"]],
        CRC32: [
            ["123456789", "cbf43926"],
            ["The quick brown fox jumps over the lazy dog", "414fa339"],
        ],
    };
    for (const [method, cases] of Object.entries(vectors)) {
        it(method, async () => {
            for (const [input, expected] of cases) {
                assert.equal(await generateHashes(input, method), expected, `${method} of "${input}"`);
            }
        });
    }
    it("hashes text as UTF-8 (checked against Node's crypto and zlib)", async () => {
        const text = "Café ✓ 😀";
        assert.equal(await generateHashes(text, "MD5"), crypto.createHash("md5").update(text, "utf8").digest("hex"));
        assert.equal(await generateHashes(text, "SHA3256"), crypto.createHash("sha3-256").update(text, "utf8").digest("hex"));
        assert.equal(crc32(text), (zlib.crc32(Buffer.from(text, "utf8")) >>> 0).toString(16).padStart(8, "0"));
    });
    it("reports an unknown method", async () => {
        await assert.rejects(generateHashes("x", "NOPE"), /Unknown hash method: NOPE/);
        await assert.rejects(generateHashes("x", "toString"), /Unknown hash method/);
    });
});
