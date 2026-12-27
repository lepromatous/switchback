> **This has moved.** Switchback is now Here’s a Job: [denver.heresajob.com](https://denver.heresajob.com/). The code, and the copy to start from for your own city, are at **[lepromatous/heresajob](https://github.com/lepromatous/heresajob)**. This repository isn't updated anymore.

# Switchback

A free job site for one community, in English and Spanish. Set it up for your city and it:

- gathers jobs from local employers every three hours, from custodians to surgeons to lawyers
- reads a person's resume on their own phone and shows the jobs that fit
- builds a resume a step at a time, by tapping, typing or talking, with ideas for more than 130 jobs, and makes Word and PDF files hiring software can read
- helps with each stage after that: online forms, interviews, following up and pay
- writes the instructions an AI app needs to fill out ten applications at once
- lets neighbors offer ten minutes to someone applying where they work
- warns about postings that look stale, repeated or like a scam

There are no ads, no accounts and no tracking. It started in Denver, Colorado.

**[Set it up for your city →](SETUP.md)** Plan on an afternoon. You don't need to know how to code.

## What it costs

Nothing, on the free plans it's built for. When a free limit is reached, that part stops until the limit resets. It doesn't start charging.

| Service | What it does | Free limit | What a normal month uses |
|---|---|---|---|
| GitHub | Keeps the files and runs the collector | 2,000 minutes a month for a private copy, no limit for a public one | Up to 1,980 minutes |
| Cloudflare | Puts the site online | Pages: no limit. People and problem reports: 100,000 requests a day | Far less |
| Resend (optional) | Sends "you have a note" emails | 100 emails a day | The site stops itself at 90 |

A web address of your own is optional. It usually costs $10 to $20 a year.

## How it works

```
 employers' public job lists
            │   every three hours
            ▼
 collector/  ──►  public/data/jobs.json  ──►  public/   the website, plain files
 (runs on GitHub)                               │
                                                ▼
                                             server/    People and problem reports
                                             (runs on Cloudflare)
```

There's nothing to compile and no packages to install. What's in the folder is what runs.

| Folder | What's in it |
|---|---|
| `public/community/` | **Everything about your city.** Most communities never change anything else |
| `public/` | The website. `words.js` has every sentence in both languages, `screens/` has one file for each screen |
| `collector/` | Gathers the jobs. `sources/` has one file for each hiring system, `rules.mjs` sorts jobs and reads pay, shifts and requirements |
| `server/` | The small part that can't be plain files |
| `tools/` | The setup commands |
| `examples/denver/` | A finished community to copy from |
| `test/` | Checks that nothing broke |
| `history/` | When each posting appeared and went. It can't be rebuilt, so don't delete it |

## Commands

| Type this | To |
|---|---|
| `npm run setup` | Start a site for your city |
| `npm run add-employer -- "ADDRESS"` | Add an employer from its job page |
| `npm run check` | Find mistakes in your files, explained in plain words |
| `npm run collect` | Gather jobs now |
| `npm start` | See the site on your computer |
| `npm run page` | Update the page after changing the name, address or picture |
| `npm run review-key` | Make the private link for approving volunteers |
| `npm test` | Check the code |

## The rules it keeps

People trust a site like this with their job search. Please keep these when you run one.

- **It reads only what employers publish, and says who's asking.** It follows each site's rules for collectors (`robots.txt`), waits between requests, and never works around a block. LinkedIn, Indeed and others whose terms forbid copying are linked, not copied.
- **It never applies for anyone.** The person's own AI app does that, with the person's approval, on the person's device.
- **Resumes and applications never reach the site.** They stay on the person's device.
- **Phone numbers and emails stay hidden** until a volunteer says yes. Notes are deleted after 30 days.
- **It's free to the people using it.** No fees, no ads, no selling anyone's information.

## Changing the code

See [CONTRIBUTING.md](CONTRIBUTING.md), which covers adding a hiring system, a language or a kind of work.

## License

[MIT](LICENSE). Use it, change it and share it, for free. Keep the copyright notice in your copy. The font and the PDF reader keep their own licenses, which are in `public/fonts` and `public/pdf`.

## Credits

Town locations are from [GeoNames](https://www.geonames.org), CC BY 4.0. PDFs are read with [PDF.js](https://mozilla.github.io/pdf.js/), Apache 2.0. Remote jobs come from [Himalayas](https://himalayas.app) and [Jobicy](https://jobicy.com), which ask that links stay unchanged and their names stay on each job.
