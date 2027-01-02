# syntax=docker/dockerfile:1
# The voice of a lesson (serve.py), for Railway, built from this folder alone. Everything it needs is inside, so waking
# downloads nothing. How it is set there: docs/running/railway.md.
FROM python:3.12-slim-bookworm AS model
WORKDIR /make
COPY requirements-make.txt ./
# The one without a graphics card: the usual one is gigabytes larger.
RUN pip install --no-cache-dir -r requirements-make.txt --extra-index-url https://download.pytorch.org/whl/cpu torch==2.8.0+cpu
COPY make_model.py profile.json ./
RUN python make_model.py /model && chmod -R a+r /model

FROM python:3.12-slim-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /voice
COPY requirements.txt ./
# Without what it asks for: one of those, which it never uses for English, brings PyTorch.
RUN pip install --no-cache-dir --no-deps misaki==0.9.4 && pip install --no-cache-dir -r requirements.txt
COPY --from=model /model ./model
COPY say.py serve.py profile.json ./
RUN python -m compileall -q . && useradd speaker
ENV PYTHONUNBUFFERED=1 MALLOC_ARENA_MAX=2 THREADS=2 HOST=:: PORT=8880
USER speaker
EXPOSE 8880
CMD ["python", "serve.py"]
