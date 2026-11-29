import siteConfig from './data/config.json';

const siteName = siteConfig.siteName;

let postsRequest;

async function fetchJson(url, signal) {
  const res = await fetch(url, { signal });

  if (!res.ok) {
    throw new Error(`${res.status} ${url}`);
  }
  return res.json();
}

function fetchPosts() {
  if (!postsRequest) {
    postsRequest = fetchJson('/posts.json').catch(error => {
      postsRequest = undefined;
      throw error;
    });
  }
  return postsRequest;
}

export function routeOf(pathname) {
  const parts = pathname.replace(/\.html$/, '').split('/').filter(Boolean);

  if (parts.length === 0 || (parts.length === 1 && parts[0] === 'index')) {
    return { name: 'home' };
  }

  if (parts.length === 1 && parts[0] === 'tags') {
    return { name: 'tags' };
  }

  if (parts[0] === 'tag' && parts[1]) {
    return { name: 'tag', tag: decodeURIComponent(parts[1]) };
  }

  if (parts.length === 1 && parts[0] === 'about') {
    return { name: 'post', url: '/about.json', title: 'About' };
  }

  if (parts.length === 4 && !parts[3].includes('.')) {
    return { name: 'post', url: `/${parts.join('/')}.json` };
  }

  return null;
}

export async function loadPage(pathname, signal) {
  const route = routeOf(pathname);

  switch (route?.name) {
    case 'home':
      return { status: 'home', posts: await fetchPosts(), title: siteName };

    case 'tags':
      return { status: 'tags-cloud', posts: await fetchPosts(), title: `Tags | ${siteName}` };

    case 'tag': {
      const posts = await fetchPosts();
      return {
        status: 'home',
        posts : posts.filter(post => post.tags?.includes(route.tag)),
        title : `Tag: ${route.tag} | ${siteName}`,
      };
    }

    case 'post': {
      const post = await fetchJson(route.url, signal);
      return { status: 'post', post, title: `${route.title ?? post.title} | ${siteName}` };
    }

    default:
      return { status: '404', title: siteName };
  }
}
