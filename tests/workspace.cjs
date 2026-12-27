const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
    headless: true,
  });
  const p = await browser.newPage({ viewport: { width: 1300, height: 880 } });
  p.setDefaultTimeout(10000);
  p.on("pageerror", (e) => console.error(e.message.slice(0, 140)));
  p.on("response", (r) => {
    if (r.status() >= 400 || r.url().includes("/vision/"))
      console.log(r.status(), r.url().split("?")[0].slice(0, 110));
  });
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const fill = (key, val) =>
    p.locator(".bg-studio [name=" + key + "]").fill(val);
  try {
    await p.goto(process.argv[2], {
      waitUntil: "domcontentloaded",
      timeout: 45000,
    });
    await p.waitForSelector(".bg-dial");
    await p.waitForTimeout(800);
    console.log("score", await p.locator(".bg-dial").innerText());

    console.log(
      await p.getByText("Calibrated defect estimate").locator("..").innerText(),
    );
    await click("Logbook");
    for (let i = 1; i <= 3; i++) {
      await fill("date", "2024-0" + i + "-15");
      await fill("point", "sample");
      await fill("width", String(i / 10));
      await fill("note", "smoke test " + i);
      await click("Save entry");
      await p.waitForSelector("article >> text=smoke test " + i);
    }
    await click("Overview");
    await p.getByText(/Projected .*days/).waitFor();
    console.log("trend ok");
    await click("Logbook");
    await p.getByLabel("Record type").selectOption("Repair");
    await fill("date", "2024-05-01");
    await fill("note", "test repair");
    await click("Save entry");
    await p.waitForSelector("article >> text=test repair");
    await click("Overview");
    await p.getByText(/Add measured crack/).waitFor();
    console.log("reset ok");
    await click("Photo lab");
    await p
      .locator(".bg-studio input[type=file]")
      .setInputFiles(process.argv[3]);
    await p.locator(".bg-studio input[type=checkbox]").check();
    await click("Classify this region");
    console.log(
      await p
        .locator(".bg-panel .bg-callout,.bg-panel [role=alert]")
        .first()
        .innerText({ timeout: 55000 }),
    );
    await p
      .locator('[aria-label="Class activation map"] span')
      .nth(48)
      .waitFor();
    await click("Save view to gallery");
    await p.waitForSelector(".bg-panel article img");
    await click("Cloud");
    let object;
    await p.route("https://cloud-test.invalid/backup", (r) => {
      if (r.request().method() === "PUT") object = r.request().postDataBuffer();
      return r.fulfill({
        status: 200,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-methods": "PUT, GET",
          "access-control-allow-headers": "Content-Type",
        },
        body: r.request().method() === "GET" ? object : "",
      });
    });
    const password = p.getByLabel("Backup passphrase"),
      link = p.getByLabel("Signed HTTPS link");
    p.on("dialog", (d) => d.accept());
    await password.fill("test-only sample");
    await link.fill("https://cloud-test.invalid/backup");
    await click("Upload encrypted snapshot");
    await p.getByText(/Cloud storage accepted/).waitFor();
    if (!object || object.includes("smoke test")) throw Error("bad backup");
    console.log("encrypted", object.length);
    await password.fill("wrong wrong wrong");
    await link.fill("https://cloud-test.invalid/backup");
    await click("Restore from cloud");
    await p.getByText(/Could not finish/).waitFor();
    await password.fill("test-only sample");
    await link.fill("https://cloud-test.invalid/backup");
    await click("Restore from cloud");
    await p.waitForSelector(".bg-dial");
    console.log("restore ok");
    await p.setViewportSize({ width: 390, height: 844 });
    for (const t of ["Overview", "Cloud", "Logbook", "Photo lab"]) {
      await click(t);
      console.log(
        t,
        await p.evaluate(() => document.documentElement.scrollWidth),
      );
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 550));
  process.exitCode = 1;
});
