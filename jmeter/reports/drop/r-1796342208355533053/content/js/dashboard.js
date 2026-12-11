/*
   Licensed to the Apache Software Foundation (ASF) under one or more
   contributor license agreements.  See the NOTICE file distributed with
   this work for additional information regarding copyright ownership.
   The ASF licenses this file to You under the Apache License, Version 2.0
   (the "License"); you may not use this file except in compliance with
   the License.  You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
*/
var showControllersOnly = false;
var seriesFilter = "";
var filtersOnlySampleSeries = true;

/*
 * Add header in statistics table to group metrics by category
 * format
 *
 */
function summaryTableHeader(header) {
    var newRow = header.insertRow(-1);
    newRow.className = "tablesorter-no-sort";
    var cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 1;
    cell.innerHTML = "Requests";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 3;
    cell.innerHTML = "Executions";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 7;
    cell.innerHTML = "Response Times (ms)";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 1;
    cell.innerHTML = "Throughput";
    newRow.appendChild(cell);

    cell = document.createElement('th');
    cell.setAttribute("data-sorter", false);
    cell.colSpan = 2;
    cell.innerHTML = "Network (KB/sec)";
    newRow.appendChild(cell);
}

/*
 * Populates the table identified by id parameter with the specified data and
 * format
 *
 */
function createTable(table, info, formatter, defaultSorts, seriesIndex, headerCreator) {
    var tableRef = table[0];

    // Create header and populate it with data.titles array
    var header = tableRef.createTHead();

    // Call callback is available
    if(headerCreator) {
        headerCreator(header);
    }

    var newRow = header.insertRow(-1);
    for (var index = 0; index < info.titles.length; index++) {
        var cell = document.createElement('th');
        cell.innerHTML = info.titles[index];
        newRow.appendChild(cell);
    }

    var tBody;

    // Create overall body if defined
    if(info.overall){
        tBody = document.createElement('tbody');
        tBody.className = "tablesorter-no-sort";
        tableRef.appendChild(tBody);
        var newRow = tBody.insertRow(-1);
        var data = info.overall.data;
        for(var index=0;index < data.length; index++){
            var cell = newRow.insertCell(-1);
            cell.innerHTML = formatter ? formatter(index, data[index]): data[index];
        }
    }

    // Create regular body
    tBody = document.createElement('tbody');
    tableRef.appendChild(tBody);

    var regexp;
    if(seriesFilter) {
        regexp = new RegExp(seriesFilter, 'i');
    }
    // Populate body with data.items array
    for(var index=0; index < info.items.length; index++){
        var item = info.items[index];
        if((!regexp || filtersOnlySampleSeries && !info.supportsControllersDiscrimination || regexp.test(item.data[seriesIndex]))
                &&
                (!showControllersOnly || !info.supportsControllersDiscrimination || item.isController)){
            if(item.data.length > 0) {
                var newRow = tBody.insertRow(-1);
                for(var col=0; col < item.data.length; col++){
                    var cell = newRow.insertCell(-1);
                    cell.innerHTML = formatter ? formatter(col, item.data[col]) : item.data[col];
                }
            }
        }
    }

    // Add support of columns sort
    table.tablesorter({sortList : defaultSorts});
}

$(document).ready(function() {

    // Customize table sorter default options
    $.extend( $.tablesorter.defaults, {
        theme: 'blue',
        cssInfoBlock: "tablesorter-no-sort",
        widthFixed: true,
        widgets: ['zebra']
    });

    var data = {"OkPercent": 100.0, "KoPercent": 0.0};
    var dataset = [
        {
            "label" : "FAIL",
            "data" : data.KoPercent,
            "color" : "#FF6347"
        },
        {
            "label" : "PASS",
            "data" : data.OkPercent,
            "color" : "#9ACD32"
        }];
    $.plot($("#flot-requests-summary"), dataset, {
        series : {
            pie : {
                show : true,
                radius : 1,
                label : {
                    show : true,
                    radius : 3 / 4,
                    formatter : function(label, series) {
                        return '<div style="font-size:8pt;text-align:center;padding:2px;color:white;">'
                            + label
                            + '<br/>'
                            + Math.round10(series.percent, -2)
                            + '%</div>';
                    },
                    background : {
                        opacity : 0.5,
                        color : '#000'
                    }
                }
            }
        },
        legend : {
            show : true
        }
    });

    // Creates APDEX table
    createTable($("#apdexTable"), {"supportsControllersDiscrimination": true, "overall": {"data": [0.72, 500, 1500, "Total"], "isController": false}, "titles": ["Apdex", "T (Toleration threshold)", "F (Frustration threshold)", "Label"], "items": [{"data": [1.0, 500, 1500, "05 DONE"], "isController": false}, {"data": [1.0, 500, 1500, "13 PENDING = 0 до запуска scylla3 "], "isController": false}, {"data": [1.0, 500, 1500, "16  аналитика пуста до запуска scylla3:"], "isController": false}, {"data": [1.0, 500, 1500, "24 rec hinted handoff"], "isController": false}, {"data": [0.0, 500, 1500, "20 repair"], "isController": false}, {"data": [0.0, 500, 1500, "00 дропнуть всё"], "isController": false}, {"data": [1.0, 500, 1500, "01 вход"], "isController": false}, {"data": [0.0, 500, 1500, "18 пуск scylla3"], "isController": false}, {"data": [1.0, 500, 1500, "21 PENDING !=0 "], "isController": false}, {"data": [1.0, 500, 1500, "22 Аналитика непуста"], "isController": false}, {"data": [1.0, 500, 1500, "11 чтение с кворумом"], "isController": false}, {"data": [1.0, 500, 1500, "02 новая книга"], "isController": false}, {"data": [1.0, 500, 1500, "12 удаляем события"], "isController": false}, {"data": [1.0, 500, 1500, "15 DONE = 0 до запуска scylla3"], "isController": false}, {"data": [0.0, 500, 1500, "08 немедленная очистка tombstones"], "isController": false}, {"data": [0.0, 500, 1500, "23 rec tombstone GC"], "isController": false}, {"data": [1.0, 500, 1500, "09 отключение hinted handoff"], "isController": false}, {"data": [1.0, 500, 1500, "19 чтение до repair"], "isController": false}, {"data": [1.0, 500, 1500, "14 IN_PROGRESS = 0 до запуска scylla3 "], "isController": false}, {"data": [1.0, 500, 1500, "03 PENDING"], "isController": false}, {"data": [1.0, 500, 1500, "04 IN_PROGRESS"], "isController": false}, {"data": [0.0, 500, 1500, "17 compaction на scylla1 и scylla2"], "isController": false}, {"data": [1.0, 500, 1500, "06 удаление"], "isController": false}, {"data": [1.0, 500, 1500, "07 проверка записи"], "isController": false}, {"data": [0.0, 500, 1500, "10 дроп scylla3"], "isController": false}]}, function(index, item){
        switch(index){
            case 0:
                item = item.toFixed(3);
                break;
            case 1:
            case 2:
                item = formatDuration(item);
                break;
        }
        return item;
    }, [[0, 0]], 3);

    // Create statistics table
    createTable($("#statisticsTable"), {"supportsControllersDiscrimination": true, "overall": {"data": ["Total", 25, 0, 0.0, 2091.8399999999997, 11, 18515, 160.0, 8550.800000000016, 16847.299999999996, 18515.0, 0.4681034321343644, 0.1527918858951074, 0.11815954603329153], "isController": false}, "titles": ["Label", "#Samples", "FAIL", "Error %", "Average", "Min", "Max", "Median", "90th pct", "95th pct", "99th pct", "Transactions/s", "Received", "Sent"], "items": [{"data": ["05 DONE", 1, 0, 0.0, 303.0, 303, 303, 303.0, 303.0, 303.0, 303.0, 3.3003300330033003, 1.0861437706270627, 1.1828331270627064], "isController": false}, {"data": ["13 PENDING = 0 до запуска scylla3 ", 1, 0, 0.0, 11.0, 11, 11, 11.0, 11.0, 11.0, 11.0, 90.9090909090909, 37.55326704545455, 37.73082386363637], "isController": false}, {"data": ["16  аналитика пуста до запуска scylla3:", 1, 0, 0.0, 17.0, 17, 17, 17.0, 17.0, 17.0, 17.0, 58.8235294117647, 23.322610294117645, 23.265165441176467], "isController": false}, {"data": ["24 rec hinted handoff", 1, 0, 0.0, 382.0, 382, 382, 382.0, 382.0, 382.0, 382.0, 2.617801047120419, 0.0, 0.0], "isController": false}, {"data": ["20 repair", 1, 0, 0.0, 18515.0, 18515, 18515, 18515.0, 18515.0, 18515.0, 18515.0, 0.054010261949770454, 0.024895355117472318, 0.0], "isController": false}, {"data": ["00 дропнуть всё", 1, 0, 0.0, 3253.0, 3253, 3253, 3253.0, 3253.0, 3253.0, 3253.0, 0.3074085459575776, 0.0, 0.0], "isController": false}, {"data": ["01 вход", 1, 0, 0.0, 160.0, 160, 160, 160.0, 160.0, 160.0, 160.0, 6.25, 4.052734375, 1.361083984375], "isController": false}, {"data": ["18 пуск scylla3", 1, 0, 0.0, 12956.0, 12956, 12956, 12956.0, 12956.0, 12956.0, 12956.0, 0.07718431614695893, 0.02381859756097561, 0.0], "isController": false}, {"data": ["21 PENDING !=0 ", 1, 0, 0.0, 16.0, 16, 16, 16.0, 16.0, 16.0, 16.0, 62.5, 32.2265625, 25.93994140625], "isController": false}, {"data": ["22 Аналитика непуста", 1, 0, 0.0, 16.0, 16, 16, 16.0, 16.0, 16.0, 16.0, 62.5, 31.79931640625, 24.71923828125], "isController": false}, {"data": ["11 чтение с кворумом", 1, 0, 0.0, 18.0, 18, 18, 18.0, 18.0, 18.0, 18.0, 55.55555555555555, 28.645833333333336, 23.057725694444446], "isController": false}, {"data": ["02 новая книга", 1, 0, 0.0, 13.0, 13, 13, 13.0, 13.0, 13.0, 13.0, 76.92307692307693, 50.55588942307693, 43.04387019230769], "isController": false}, {"data": ["12 удаляем события", 1, 0, 0.0, 13.0, 13, 13, 13.0, 13.0, 13.0, 13.0, 76.92307692307693, 25.69110576923077, 30.348557692307693], "isController": false}, {"data": ["15 DONE = 0 до запуска scylla3", 1, 0, 0.0, 11.0, 11, 11, 11.0, 11.0, 11.0, 11.0, 90.9090909090909, 37.55326704545455, 37.46448863636364], "isController": false}, {"data": ["08 немедленная очистка tombstones", 1, 0, 0.0, 3867.0, 3867, 3867, 3867.0, 3867.0, 3867.0, 3867.0, 0.2585983966899405, 0.0, 0.0], "isController": false}, {"data": ["23 rec tombstone GC", 1, 0, 0.0, 3399.0, 3399, 3399, 3399.0, 3399.0, 3399.0, 3399.0, 0.2942041776993233, 0.0, 0.0], "isController": false}, {"data": ["09 отключение hinted handoff", 1, 0, 0.0, 378.0, 378, 378, 378.0, 378.0, 378.0, 378.0, 2.6455026455026456, 0.0, 0.0], "isController": false}, {"data": ["19 чтение до repair", 1, 0, 0.0, 16.0, 16, 16, 16.0, 16.0, 16.0, 16.0, 62.5, 25.81787109375, 25.93994140625], "isController": false}, {"data": ["14 IN_PROGRESS = 0 до запуска scylla3 ", 1, 0, 0.0, 11.0, 11, 11, 11.0, 11.0, 11.0, 11.0, 90.9090909090909, 37.55326704545455, 38.0859375], "isController": false}, {"data": ["03 PENDING", 1, 0, 0.0, 320.0, 320, 320, 320.0, 320.0, 320.0, 320.0, 3.125, 1.812744140625, 1.141357421875], "isController": false}, {"data": ["04 IN_PROGRESS", 1, 0, 0.0, 304.0, 304, 304, 304.0, 304.0, 304.0, 304.0, 3.289473684210526, 1.0986328125, 1.1917917351973684], "isController": false}, {"data": ["17 compaction на scylla1 и scylla2", 1, 0, 0.0, 2579.0, 2579, 2579, 2579.0, 2579.0, 2579.0, 2579.0, 0.38774718883288095, 0.0, 0.0], "isController": false}, {"data": ["06 удаление", 1, 0, 0.0, 82.0, 82, 82, 82.0, 82.0, 82.0, 82.0, 12.195121951219512, 4.0729801829268295, 4.334984756097561], "isController": false}, {"data": ["07 проверка записи", 1, 0, 0.0, 42.0, 42, 42, 42.0, 42.0, 42.0, 42.0, 23.809523809523807, 12.276785714285714, 9.88188244047619], "isController": false}, {"data": ["10 дроп scylla3", 1, 0, 0.0, 5614.0, 5614, 5614, 5614.0, 5614.0, 5614.0, 5614.0, 0.17812611328820804, 0.012350541058069113, 0.0], "isController": false}]}, function(index, item){
        switch(index){
            // Errors pct
            case 3:
                item = item.toFixed(2) + '%';
                break;
            // Mean
            case 4:
            // Mean
            case 7:
            // Median
            case 8:
            // Percentile 1
            case 9:
            // Percentile 2
            case 10:
            // Percentile 3
            case 11:
            // Throughput
            case 12:
            // Kbytes/s
            case 13:
            // Sent Kbytes/s
                item = item.toFixed(2);
                break;
        }
        return item;
    }, [[0, 0]], 0, summaryTableHeader);

    // Create error table
    createTable($("#errorsTable"), {"supportsControllersDiscrimination": false, "titles": ["Type of error", "Number of errors", "% in errors", "% in all samples"], "items": []}, function(index, item){
        switch(index){
            case 2:
            case 3:
                item = item.toFixed(2) + '%';
                break;
        }
        return item;
    }, [[1, 1]]);

        // Create top5 errors by sampler
    createTable($("#top5ErrorsBySamplerTable"), {"supportsControllersDiscrimination": false, "overall": {"data": ["Total", 25, 0, "", "", "", "", "", "", "", "", "", ""], "isController": false}, "titles": ["Sample", "#Samples", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors", "Error", "#Errors"], "items": [{"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}, {"data": [], "isController": false}]}, function(index, item){
        return item;
    }, [[0, 0]], 0);

});
