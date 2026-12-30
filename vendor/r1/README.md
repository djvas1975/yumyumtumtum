Free, open-source libraries the Library's reader loads only when a book needs them (nothing loads from another site).
- pdfjs-dist 6.5.438 (Apache-2.0)
- dompurify 3.5.2 ((MPL-2.0 OR Apache-2.0))
- mammoth 1.13.1 (BSD-2-Clause)
- foliate-js 1.0.1 (MIT)
- tesseract.js 7.0.0 (Apache-2.0)
- tesseract.js-core 7.0.0 (Apache-2.0)
- libarchive.js 2.0.2 (MIT)
- @tesseract.js-data/eng 4.0.0_best_int (English reading data for tesseract, Apache-2.0)
To update one: put the new files in a new folder (r2) and change LIBV in tools/app/69-reader.js and tools/build.py.
