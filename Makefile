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

bench: build
	@for file in bench/*.js; do echo; bun $$file || exit 1; done

.PHONY: install build dev clean fmt bench
