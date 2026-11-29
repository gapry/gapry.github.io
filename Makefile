install:
	bun install

build:
	bun run build

dev:
	bun run dev

clean:
	bun run clean

fmt:
	bunx eslint --fix .

.PHONY: install build dev clean fmt
