import fetch from "node-fetch";

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed. Use POST." });
  }

  try {
    const { handle, post_count = 10 } = req.body;

    if (!handle) {
      return res.status(400).json({ error: "Missing Instagram handle" });
    }

    // Remove @ if provided
    const username = handle.replace(/^@/, "");

    // Call Apify Actor
    const actorUrl = `https://api.apify.com/v2/acts/apify~instagram-post-scraper/run-sync-get-dataset-items?token=${process.env.APIFY_TOKEN}`;

    const actorInput = {
      profiles: [username],
      resultsLimit: post_count
    };

    const apifyRes = await fetch(actorUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(actorInput)
    });

    const data = await apifyRes.json();

    // Shape the response
    const output = {
      account: {
        username,
        followers: data?.[0]?.ownerProfile?.edge_followed_by?.count || null,
        following: data?.[0]?.ownerProfile?.edge_follow?.count || null,
      },
      recent_posts: data.map(post => ({
        type: post.__typename,
        caption: post.edge_media_to_caption?.edges?.[0]?.node?.text || "",
        likes: post.edge_liked_by?.count || 0,
        comments: post.edge_media_to_comment?.count || 0,
        hashtags: (post.edge_media_to_caption?.edges?.[0]?.node?.text.match(/#\w+/g) || [])
      }))
    };

    res.status(200).json(output);

  } catch (error) {
    console.error("Error in /api/ig/fetch:", error);
    res.status(500).json({ error: "Failed to fetch Instagram data" });
  }
};
