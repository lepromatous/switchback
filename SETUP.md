# Set it up for your city

Plan on an afternoon. You'll have a working site after step 6. Steps 7 to 9 are optional.

**What you need**

- A free [GitHub](https://github.com/signup) account, which holds the files
- A free [Cloudflare](https://dash.cloudflare.com/sign-up) account, which puts the site online
- Someone who knows the city: who the big employers are, where the job centers are

**About typing commands.** A few steps ask you to type a command. You can do that in your web browser with nothing to install: on your copy's GitHub page, press **Code**, then **Codespaces**, then **Create codespace**. The box at the bottom is where commands go. GitHub includes some free hours each month. If you'd rather work on your own computer, install [Node](https://nodejs.org) version 22.15 or newer.

---

## 1. Make your own copy

On this project's GitHub page, press **Use this template**, then **Create a new repository**. Name it something like `kansas-city-jobs`.

Private or public both work. A private copy gets 2,000 free collecting minutes a month, which is enough. A public copy has no limit.

Open it in a codespace, or download it to your computer.

## 2. Tell it your city

```
npm run setup
```

It asks for your city, your state, a name for the site, its web address, and how far out to go. If you don't have an address yet, press Enter; you'll fill it in at step 6.

It then writes the files in `public/community/`, including every town within reach. If your area crosses a state line, as Kansas City's does, both sides are included.

Open `public/community/towns.js` and read the list. Take out towns nobody commutes to. Add the airport, the big hospital campus and the business parks under `LANDMARKS`, because postings often name those instead of a town.

## 3. Add employers

This is what makes the site useful, and it's where your time is best spent.

```
npm run add-employer -- "https://acme.wd1.myworkdayjobs.com/Careers" "Acme Health"
```

Give it the address of an employer's job page and the name people know it by. It works out which hiring system they use, shows you the jobs it found, and adds the employer.

**Finding the right address.** Go to the employer's website, find "Careers", and open any job. Look at the address bar:

| If the address has | It's | Can the site read it? |
|---|---|---|
| `myworkdayjobs.com` | Workday, used by most big employers | Yes |
| `governmentjobs.com/careers/NAME` | NEOGOV, used by many cities, counties and states | Yes |
| `oraclecloud.com` … `/sites/` | Oracle, used by some school districts and national companies | Yes |
| `NAME.bamboohr.com` | BambooHR, used by nonprofits and small companies | Yes |
| `greenhouse.io`, `lever.co`, `ashbyhq.com` | Used by technology and science companies | Yes |
| The employer's own name, like `jobs.acme.com` | Its own job site. Many publish a list of their job pages, and the tool looks for it | Often. Read its terms first (below) |
| `icims.com`, `taleo.net`, `paylocity.com`, `adp.com`, `smartrecruiters.com` and others | | No. Link to it instead (step 4) |

**Before you add an employer's own job site,** open its "Terms of use", usually at the bottom of the page. If they say no to robots, or no to showing its pages on other sites, don't add it. Link to it instead (step 4). If a site answers with a page that checks for a human, treat that as a no too.

**Who to add first.** These hire the most people, at every level of schooling:

1. The city, the counties and the state
2. School districts, community colleges and universities
3. Hospitals and clinics, especially the public hospital
4. The bus and train agency, and the airport
5. Warehouses, hotels, grocery chains and food companies
6. Legal aid, the food bank and other nonprofits

Federal court jobs and jobs done from home are already on. Twenty employers make a good start.

**Extra notes on an employer.** Everything you add lands in `public/community/employers.json`, one line each. You can add these to a line by hand:

| Add | When |
|---|---|
| `"town": "Olathe"` | All its jobs are in one town |
| `"many": true` | It hires in many states, so each job's town gets checked. The tool adds this for you |
| `"multi": true` | It posts one job in several cities at once |
| `"home": true` | You also want its jobs that can be done from anywhere in the country |
| `"all": true` | Its job addresses don't name the town, so every page has to be opened. Only for an employer's own site with a few hundred jobs or fewer |
| `"field": "bio"`, `"tech"`, `"space"` or `"legal"` | Every job there should also show up under that kind of work |

**A business with no online job page** can still be listed. Add it to `public/community/local-jobs.json`:

```json
[
  {
    "id": "local-1",
    "emp": "Example Bakery",
    "title": "Baker",
    "url": "https://example.com/jobs",
    "loc": "Olathe",
    "town": "Olathe",
    "cat": "food",
    "posted": "2027-01-05",
    "closes": "2027-01-31",
    "pay": { "min": 21, "max": 23, "per": "hour" }
  }
]
```

`cat` is the kind of work: one of the names after `k_` in `public/words.js`. The job comes off the site after its closing day.

## 4. Add local help and links

Open `public/community/help.js`. It has four lists:

- **`RIGHTS`**: what employers in your state can't ask, for the Help page. Leave it empty until you've checked with your state's labor department.
- **`CENTERS`**: places that help people find work in person, for free. Every state has them. [Find yours here](https://www.careeronestop.org/LocalHelp/AmericanJobCenters/find-american-job-centers.aspx), and call to check the hours.
- **`SITES`**: big employers and job boards the site can't read. They appear when a search needs to go further. Start with your state's job board, the hospitals and the state courts. The National Labor Exchange is already there: it covers the whole country, and `exchange('NAME')` links straight to one employer's jobs, already searched.
- **`MORE`**: anything else worth a link.

Then open `public/community/settings.js` and look at `law`. Two answers change what the site tells people:

- Must job postings show the pay in your state?
- Are applications barred from asking for age, birth date or graduation years?

Your state labor department's website has the answers. If you aren't sure, leave them as `false`.

For a finished example of every file, look in `examples/denver/`.

## 5. Check it and look at it

```
npm run check
npm run collect
npm start
```

`check` lists anything wrong, in plain words. `collect` takes about five minutes. `start` shows the site; in a codespace, press **Open in Browser** when it offers.

Big employers can come up short the first day. Their systems slow down anyone who asks a lot at once, so the collector takes its time and catches up over the next few runs.

## 6. Put it online

**Save your work to GitHub.** In a codespace, open the branch icon on the left, type a short message, and press **Commit**, then **Sync**. On a computer: `git add -A`, `git commit -m "My city"`, `git push`.

**Connect Cloudflare.**

1. In the [Cloudflare dashboard](https://dash.cloudflare.com), open **Workers & Pages** and press **Create application**.
2. Choose **GitHub**, sign in, and pick your copy.
3. Name it. If you choose something other than `community-jobs`, put the same name in `wrangler.jsonc`, or the build fails.
4. Leave everything else as it is and press **Save and Deploy**.

After a minute or two your site is live at an address ending in `workers.dev`. Cloudflare makes the database by itself.

**Tell the site its address.** Put it in `public/community/settings.js`, with a slash at the end. Then run `npm run page` and save to GitHub again.

**To use your own address,** open your Worker in Cloudflare, then **Settings**, **Domains & Routes**, **Add**. The address has to be managed by Cloudflare. Update `settings.js` and run `npm run page` again.

**Turn on the collector.** On GitHub, open the **Actions** tab. If it asks, allow workflows. Choose **Collect jobs** and press **Run workflow**. From then on it runs every three hours.

**Make sure nothing can cost money.** On GitHub, open your account's **Settings**, then **Billing**, then **Budgets**. Set Actions to $0 and turn on "Stop usage when budget limit is reached".

You have a job site.

## 7. Optional: People

People lets someone who works at a place offer ten minutes to someone applying there. It stays closed until you turn it on, because every new volunteer has to be approved by a person.

```
npm run review-key
```

It prints a private key and tells you where to put it in Cloudflare. It also prints a private link for your own device, where you'll approve volunteers and read problem reports.

Only turn this on if somebody will look at it every few days.

## 8. Optional: emails

Without this, volunteers have to come back to the site to see their notes, and so do you.

1. Make a free account at [Resend](https://resend.com) and add your domain. This needs an address of your own; a `workers.dev` one won't do. Resend shows you a few records to add, and can add them to Cloudflare for you.
2. In Resend, make an API key that can only send.
3. In Cloudflare, open your Worker, then **Settings**, then **Variables and Secrets**. Add a secret named `RESEND_KEY` with that key.
4. In `settings.js`, fill in `mailFrom`, for example `KC Jobs <people@example.org>`. Save to GitHub.
5. On your review page, enter your own email to hear about new volunteers and reports.

Keep keys in Cloudflare and GitHub's secret boxes. Never put one in a file, a message or a chat.

## 9. Optional: federal jobs

Veterans' hospitals, parks, military bases and most other federal employers list their jobs on USAJOBS. Reading it needs a free key.

1. Ask for a key at [developer.usajobs.gov](https://developer.usajobs.gov).
2. On GitHub, open your copy's **Settings**, then **Secrets and variables**, then **Actions**. Add two secrets: `USAJOBS_EMAIL`, the email you signed up with, and `USAJOBS_KEY`.

---

## Before you tell people about it

- [ ] `npm run check` says nothing is broken
- [ ] There are at least twenty employers, and more than half aren't office jobs
- [ ] You searched for "janitor", "nurse", "warehouse" and "driver", and each found something nearby
- [ ] You opened five jobs, and each led to the right page on the employer's site
- [ ] You called every job center to check its hours
- [ ] You tried it on a phone, in English and in Spanish
- [ ] A Spanish speaker read what you wrote in `help.js`
- [ ] If People is on, you signed up as a volunteer, approved yourself, and sent yourself a note

Then show it to a job center, a library and a church or two. They'll know who needs it.

## Looking after it

Expect about half an hour a month.

- **GitHub emails you when something breaks.** After every collection, the site checks itself. The end of the log says what's wrong. If one employer fails, its last jobs stay up for three days and the rest carry on.
- **"Where these jobs come from"**, at the bottom of the site, shows which employers are working.
- **Employers change hiring systems.** When one goes quiet for a week, delete it from `employers.json` and add it again from its new address.
- **AI apps change their prices and menus.** They're described in `public/helpers.js`. Look them over every couple of months.
- **After 60 days with no changes, GitHub can pause the timer** on a public copy. Saved jobs count as changes, so this only happens if collecting has stopped. The Actions tab has a button to turn it back on.

## Changing how it looks and reads

| To change | Edit | Then |
|---|---|---|
| The name, city or address | `public/community/settings.js` | `npm run page` |
| The picture behind the title | `public/community/picture.svg` | `npm run page` |
| The picture in link previews | Add `public/community/share.png`, 1200 by 630 | `npm run page` |
| Colors | The top of `public/style.css` | |
| Any sentence | `public/words.js`, in both languages | `npm test` |
| What a search finds | The list at the top of `public/find.js` | `npm test` |
| The climb on "My progress" | `climb` in `settings.js`; Denver's example uses its mountains | |

## Adding it to a website you already have

The job site can live in one folder of a bigger site, as Denver's does.

- Put `public/` in a folder of your site, such as `jobs/`.
- In `settings.js`, use the full address, such as `https://example.org/jobs/`, and run `npm run page`.
- In `wrangler.jsonc`, change `/api/*` to `/jobs/api/*`. In `_headers`, change `/*` to `/jobs/*`.
- Delete the job site's own `robots.txt` and `sitemap.xml`. Add `Disallow: /jobs/api/` to your site's `robots.txt`.

## Outside the United States

The site, the search and most hiring systems work anywhere. These parts assume the United States: the town list in `tools/us-towns.csv`, state names in `public/places.js`, dollars and pay rules in `collector/rules.mjs`, and the federal sources. Expect to need someone who can code.
