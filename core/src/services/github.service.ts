import https from 'https';

export interface GitHubProfile {
    login: string;
    name: string | null;
    bio: string | null;
    location: string | null;
    company: string | null;
    blog: string | null;
    public_repos: number;
    followers: number;
    following: number;
    avatar_url: string;
    html_url: string;
    created_at: string;
}

export interface GitHubRepo {
    name: string;
    description: string | null;
    language: string | null;
    stargazers_count: number;
    html_url: string;
    topics: string[];
}

export interface GitHubScrapeResult {
    profile: GitHubProfile;
    topRepos: GitHubRepo[];
    languages: string[];
    topics: string[];
}

const GITHUB_API_BASE = 'api.github.com';

function githubGet<T>(path: string): Promise<T> {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: GITHUB_API_BASE,
            path,
            method: 'GET',
            headers: {
                'User-Agent': 'VeriHire-Backend/1.0',
                'Accept': 'application/vnd.github.v3+json',
                ...(process.env.GITHUB_TOKEN
                    ? { Authorization: `token ${process.env.GITHUB_TOKEN}` }
                    : {}),
            },
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk: Buffer) => { data += chunk.toString(); });
            res.on('end', () => {
                if (res.statusCode && res.statusCode >= 400) {
                    reject(new Error(`GitHub API error ${res.statusCode}: ${data}`));
                    return;
                }
                try {
                    resolve(JSON.parse(data) as T);
                } catch {
                    reject(new Error('Failed to parse GitHub API response'));
                }
            });
        });

        req.on('error', reject);
        req.setTimeout(8000, () => {
            req.destroy();
            reject(new Error('GitHub API request timed out'));
        });
        req.end();
    });
}

export class GitHubService {
    async scrapeProfile(username: string): Promise<GitHubScrapeResult> {
        const profile = await githubGet<GitHubProfile>(`/users/${encodeURIComponent(username)}`);

        const repos = await githubGet<GitHubRepo[]>(
            `/users/${encodeURIComponent(username)}/repos?sort=stars&per_page=10&type=owner`
        );

        // Aggregate languages and topics from top repos
        const languageSet = new Set<string>();
        const topicSet = new Set<string>();

        repos.forEach((repo) => {
            if (repo.language) languageSet.add(repo.language);
            repo.topics?.forEach((t) => topicSet.add(t));
        });

        return {
            profile,
            topRepos: repos.slice(0, 5),
            languages: Array.from(languageSet),
            topics: Array.from(topicSet),
        };
    }
}

export const gitHubService = new GitHubService();
