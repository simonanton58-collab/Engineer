Tesseract.js 7.0.0 (Apache License 2.0)
https://github.com/naptha/tesseract.js
Local browser API and worker, taken unchanged from the tesseract.js 7.0.0 distribution:
tesseract.min.js and dist/worker.min.js (copied as ocr-worker.min.js).
License and bundled third-party notices are in this directory.

The OCR worker downloads its version-pinned WebAssembly core (tesseract.js-core 7.0.0)
and Russian/English traineddata from jsDelivr on first use; the worker processes the
user's image locally. The app does not upload the image to a server. Manual text and
calibration features do not require downloading OCR models.
