const POST_GRAPHQL_FIELDS = `
  slug
  title
  coverImage {
    url
  }
  date
  author {
    name
    picture {
      url
    }
  }
  excerpt
  content {
    json
    links {
      entries {
        block {
          sys {
            id
          }
          __typename
          ... on YoutubeVideo {
            videoId
          }
        }
      }
      assets {
        block {
          sys {
            id
          }
          url
          description
        }
      }
    }
  }
`;
const POSTS_GRAPHQL_FIELDS = `
  slug
  title
  subType
  coverImage {
    url
  }
  date
  author {
    name
    picture {
      url
    }
  }
  excerpt
`;

const PRODUCT_GRAPHQL_FIELDS = `
  slug
  title
  imageCollection {
    items {
      url
    }
  }
  qpay
  date
  new
  price
  originalPrice
  content {
    json
    links {
      entries {
        block {
          sys {
            id
          }
          __typename
          ... on YoutubeVideo {
            videoId
          }
        }
      }
      assets {
        block {
          sys {
            id
          }
          url
          description
        }
      }
    }
  }
`;
const PRODUCTS_GRAPHQL_FIELDS = `
  slug
  title
  imageCollection {
    items {
      url
    }
  }
  qpay
  date
  new
  price
  originalPrice
`;
const COURSE_GRAPHQL_FIELDS = `
  slug
  title
  short {
    json
  }
  imageCollection {
    items {
      url
    }
  }
  qpay
  date
  price
  originalPrice
  content {
    json
    links {
      entries {
        block {
          sys {
            id
          }
          __typename
          ... on YoutubeVideo {
            videoId
          }
        }
      }
      assets {
        block {
          sys {
            id
          }
          url
          description
        }
      }
    }
  }
`;
const COURSES_GRAPHQL_FIELDS = `
  slug
  title
  short {
    json
  }
  imageCollection {
    items {
      url
    }
  }
  qpay
  date
  price
  originalPrice
`;
const PROJECTS_GRAPHQL_FIELDS = `
  slug
  title
  clientName
  imageCollection(limit: 1) {
    items {
      url
    }
  }
  date
  new
`;

async function fetchGraphQL(query: string, preview = false): Promise<any> {
  return fetch(
    `https://graphql.contentful.com/content/v1/spaces/${process.env.CONTENTFUL_SPACE_ID}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${
          preview
            ? process.env.CONTENTFUL_PREVIEW_ACCESS_TOKEN
            : process.env.CONTENTFUL_ACCESS_TOKEN
        }`,
      },
      body: JSON.stringify({ query }),
      next: { tags: ["posts"] },
    },
  )
    .then((response) => response.json())
    .then((json) => {
      // Fail the build with Contentful's own message (e.g. a bad access token)
      // instead of letting pages silently render with no data.
      // Unpublished linked authors/assets are nullable CMS relationships. Keep
      // the usable entry while still failing on authentication/schema errors.
      const fatalErrors = json?.errors?.filter(
        (error: any) =>
          error.extensions?.contentful?.code !== "UNRESOLVABLE_LINK",
      );
      if (fatalErrors?.length) {
        const token = preview
          ? "CONTENTFUL_PREVIEW_ACCESS_TOKEN"
          : "CONTENTFUL_ACCESS_TOKEN";
        throw new Error(
          `Contentful request failed. Check ${token} and the published content model.`,
        );
      }
      if (!json?.data) throw new Error("Contentful returned no content data.");
      return json;
    });
}

function extractPost(fetchResponse: any): any {
  return fetchResponse?.data?.postCollection?.items?.[0];
}

function extractProduct(fetchResponse: any): any {
  return fetchResponse?.data?.productCollection?.items?.[0];
}

function extractCourse(fetchResponse: any): any {
  return fetchResponse?.data?.courseCollection?.items?.[0];
}

function extractPostEntries(fetchResponse: any): any[] {
  return (fetchResponse?.data?.postCollection?.items ?? []).filter(Boolean);
}

function extractProductEntries(fetchResponse: any): any[] {
  return (fetchResponse?.data?.productCollection?.items ?? []).filter(Boolean);
}

function extractCourseEntries(fetchResponse: any): any[] {
  return (fetchResponse?.data?.courseCollection?.items ?? []).filter(Boolean);
}

export async function getPreviewPostBySlug(slug: string | null): Promise<any> {
  const entry = await fetchGraphQL(
    `query {
      postCollection(where: { slug: "${slug}" }, preview: true, limit: 1) {
        items {
          ${POST_GRAPHQL_FIELDS}
        }
      }
    }`,
    true,
  );
  return extractPost(entry);
}

export async function getAllPosts(isDraftMode: boolean): Promise<any[]> {
  const entries = await fetchGraphQL(
    `query {
      postCollection(where: { slug_exists: true }, order: date_DESC) {
        items {
          ${POSTS_GRAPHQL_FIELDS}
        }
      }
    }`,
    isDraftMode,
  );
  return extractPostEntries(entries);
}

export async function getAllProducts(isDraftMode: boolean): Promise<any[]> {
  const entries = await fetchGraphQL(
    `query {
      productCollection(where: { slug_exists: true }, preview: false, order: date_DESC) {
        items {
          ${PRODUCTS_GRAPHQL_FIELDS}
        }
      }
    }`,
    isDraftMode,
  );
  return extractProductEntries(entries);
}

export async function getAllCourses(isDraftMode: boolean): Promise<any[]> {
  const entries = await fetchGraphQL(
    `query {
      courseCollection(where: { slug_exists: true }, order: date_DESC) {
        items {
          ${COURSES_GRAPHQL_FIELDS}
        }
      }
    }`,
    isDraftMode,
  );
  return extractCourseEntries(entries);
}

export async function getPostAndMorePosts(
  slug: string,
  preview: boolean,
): Promise<any> {
  const entry = await fetchGraphQL(
    `query {
      postCollection(where: { slug: "${slug}" }, preview: ${
        preview ? "true" : "false"
      }, limit: 1) {
        items {
          ${POST_GRAPHQL_FIELDS}
        }
      }
    }`,
    preview,
  );
  const entries = await fetchGraphQL(
    `query {
      postCollection(where: { slug_not_in: "${slug}" }, order: date_DESC, preview: ${
        preview ? "true" : "false"
      }, limit: 2) {
        items {
          ${POSTS_GRAPHQL_FIELDS}
        }
      }
    }`,
    preview,
  );
  return {
    post: extractPost(entry),
    morePosts: extractPostEntries(entries),
  };
}

export async function getProductAndMoreProducts(
  slug: string,
  preview: boolean,
): Promise<any> {
  const entry = await fetchGraphQL(
    `query {
      productCollection(where: { slug: "${slug}" }, preview: ${
        preview ? "true" : "false"
      }, limit: 1) {
        items {
          ${PRODUCT_GRAPHQL_FIELDS}
        }
      }
    }`,
    preview,
  );
  const entries = await fetchGraphQL(
    `query {
      productCollection(where: { slug_not_in: "${slug}" }, order: date_DESC, preview: ${
        preview ? "true" : "false"
      }, limit: 10) {
        items {
          ${PRODUCTS_GRAPHQL_FIELDS}
        }
      }
    }`,
    preview,
  );
  return {
    product: extractProduct(entry),
    moreProducts: extractProductEntries(entries),
  };
}

export async function getCourseAndMoreCourses(
  slug: string,
  preview: boolean,
): Promise<any> {
  const entry = await fetchGraphQL(
    `query {
      courseCollection(where: { slug: "${slug}" }, preview: ${
        preview ? "true" : "false"
      }, limit: 1) {
        items {
          ${COURSE_GRAPHQL_FIELDS}
        }
      }
    }`,
    preview,
  );
  const entries = await fetchGraphQL(
    `query {
      courseCollection(where: { slug_not_in: "${slug}" }, order: date_DESC, preview: ${
        preview ? "true" : "false"
      }, limit: 10) {
        items {
          ${COURSES_GRAPHQL_FIELDS}
        }
      }
    }`,
    preview,
  );
  return {
    course: extractCourse(entry),
    moreCourses: extractCourseEntries(entries),
  };
}
export async function getAllProjects(isDraftMode: boolean): Promise<any[]> {
  const entries = await fetchGraphQL(
    `query {
      projectCollection(where: { slug_exists: true }, order: date_DESC) {
        items {
          ${PROJECTS_GRAPHQL_FIELDS}
        }
      }
    }`,
    isDraftMode,
  );
  return (entries?.data?.projectCollection?.items ?? []).filter(Boolean);
}

export async function getProjectBySlug(slug: string): Promise<any> {
  const entry = await fetchGraphQL(`query {
    projectCollection(where: { slug: ${JSON.stringify(slug)} }, limit: 1) {
      items { ${PRODUCT_GRAPHQL_FIELDS} clientName }
    }
  }`);
  return entry?.data?.projectCollection?.items?.[0];
}
