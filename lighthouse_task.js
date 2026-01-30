const fs = require('fs');
const puppeteer = require('puppeteer');
const lighthouse = require('lighthouse/lighthouse-core/fraggle-rock/api.js');
const { config } = require('process');

let fields = [
    {field:"input[name='cart_name']", name:"John Doe"},
    {field:"input[name='cart_address']", name:"123 Main St"},
    {field:"input[name='cart_postal']", name:"12345"},
    {field:"input[name='cart_city']", name:"New York"},
    {field:"select[name='cart_country']", name:"UA"},
    {field:"input[name='cart_phone']", name:"555-1234"},  
    {field:"input[name='cart_email']", name:"john@example.com"},
    {field:"textarea.medium[name='cart_comment']", name:"CA"}
      
];

const waitTillHTMLRendered = async (page, timeout = 30000) => {
  const checkDurationMsecs = 1000;
  const maxChecks = timeout / checkDurationMsecs;
  let lastHTMLSize = 0;
  let checkCounts = 1;
  let countStableSizeIterations = 0;
  const minStableSizeIterations = 3;

  while(checkCounts++ <= maxChecks){
    try {
      let html = await page.content();
      let currentHTMLSize = html.length; 

      let bodyHTMLSize = await page.evaluate(() => document.body.innerHTML.length);

      //console.log('last: ', lastHTMLSize, ' <> curr: ', currentHTMLSize, " body html size: ", bodyHTMLSize);

      if(lastHTMLSize != 0 && currentHTMLSize == lastHTMLSize) 
        countStableSizeIterations++;
      else 
        countStableSizeIterations = 0; //reset the counter

      if(countStableSizeIterations >= minStableSizeIterations) {
        console.log("Fully Rendered Page: " + page.url());
        break;
      }

      lastHTMLSize = currentHTMLSize;
      await new Promise(resolve => setTimeout(resolve, checkDurationMsecs));
    } catch (e) {
      // Handle navigation/context destruction errors
      if (e.message.includes('Execution context was destroyed')) {
        console.log('Page navigated, waiting for new context...');
        await new Promise(resolve => setTimeout(resolve, 1000));
      } else {
        throw e;
      }
    }
  }  
};


async function captureReport() {

    const browser = await puppeteer.launch({args: ['--allow-no-sandbox-job', '--allow-sandbox-debugging', '--no-sandbox', '--disable-gpu', '--disable-gpu-sandbox', '--display', '--ignore-certificate-errors', '--disable-storage-reset=true']});

    const page = await browser.newPage();

    const baseURL = "http://localhost/";
    await page.setViewport({"width":1920,"height":1080});
    await page.setDefaultTimeout(10000);

    const navigationPromise = page.waitForNavigation({timeout: 30000, waitUntil: ['domcontentloaded']});
    await page.goto(baseURL);
    await navigationPromise;

    const flow = await lighthouse.startFlow(page, {
        name : "local-test",
        configContext: {
            settingsOverrides: {
                throttling: {
                    rttMs: 40,
                    throughputKbps: 10240,
                    cpuSlowdownMultiplier: 1,
                    requestLatencyMs: 0,
                    downloadThroughputKbps: 0,
                    uploadThroughputKbps: 0
                },
                throttlingMethod: "simulate",
                screenEmulation: {
                    mobile: false,
                    width: 1920,
                    height: 1080,
                    deviceScaleFactor: 1,
                    disabled: false
                },
                formFactor: "desktop",
                onlyCategories: ['performance'],
            },
        },
    });
    
    await flow.navigate(baseURL, {
		stepName: 'Open Home page'
		});
  	console.log('Home page is opened');
    await waitTillHTMLRendered(page);

    //================================ SELECTORS ================================
    const tablePageSelector        = ".page_item.page-item-13 a";
    const tableProductSelector     = ".al_archive.product-121 a";
    const addToCartButtonSelector  = "#reg_add_121 .button";
    const addToCartSelector        = ".page_item.page-item-31 a";
    const placeOrderButtonSelector = ".to_cart_submit";
    const filledFormButtonSelector = ".cart_button.button-container";
    

    //================================ NAVIGATE ================================

    //################################ Table Page ################################
    await page.waitForSelector(tablePageSelector, { timeout: 30000 });

    await flow.startTimespan({ stepName: 'Open Table page' });
        await page.click(tablePageSelector);
        await waitTillHTMLRendered(page);
    await flow.endTimespan();
    console.log('Table page is opened');
    
    //################################ Table Product ################################
    await page.waitForSelector(tableProductSelector, {timeout: 30000 });
    await flow.startTimespan({ stepName: 'Open Table Product page' });
        await page.$eval(tableProductSelector, (el) => el.click());
        await waitTillHTMLRendered(page);
    await flow.endTimespan();
    console.log('Table Product page is opened');



    //================================ ACTIONS ================================

    //################################ Add to Cart ################################
    await page.waitForSelector(addToCartButtonSelector, { timeout: 30000 });
    await flow.startTimespan({ stepName: 'Add to Cart' });
        await page.click(addToCartButtonSelector);
        await waitTillHTMLRendered(page);
    await flow.endTimespan();
    console.log('Product is added to cart');

    //################################ Go to Cart ################################
    await page.waitForSelector(addToCartSelector, { timeout: 30000 });
    await flow.startTimespan({ stepName: 'Go to Cart' });
        await page.click(addToCartSelector);
        await waitTillHTMLRendered(page);
    await flow.endTimespan();
    console.log('Cart page is opened');

    //################################ Place Order ################################
    await page.waitForSelector(placeOrderButtonSelector, { timeout: 30000 });
    await flow.startTimespan({ stepName: 'Place Order' });
        await page.click(placeOrderButtonSelector);
        await waitTillHTMLRendered(page);
    await flow.endTimespan();
    console.log('Place Order page is opened');
    
    //################################ Fill Form ################################
    for (const f of fields) {
        await page.waitForSelector(f.field);
        if (f.field.includes('select')) {
            await page.select(f.field, String(f.value || ''));
        } else {
            await page.type(f.field, String(f.value || ''));
        }
    }

    //################################ Submit Form ################################
    await page.waitForSelector(filledFormButtonSelector, { timeout: 30000 });
    await flow.startTimespan({ stepName: 'Fill Form and Submit' });
        await page.click(filledFormButtonSelector);
        await waitTillHTMLRendered(page);
    await flow.endTimespan();
    console.log('Form is filled and submitted');


    //================================ REPORT ================================
    const reportPath = __dirname + '/user-flow.report.html';
        //const reportPathJson = __dirname + '/user-flow.report.json';
       
    const report = await flow.generateReport();
        //const reportJson = JSON.stringify(flow.getFlowResult()).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
        
    fs.writeFileSync(reportPath, report);
        //fs.writeFileSync(reportPathJson, reportJson);
        
    await browser.close(); 


}

captureReport();

